/**
 * Xác thực, phân quyền và lỗi đầu vào chung của Node API.
 * Chạy: cd node_backend && npm test
 */
const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { startServer, tokenFor, query, stub, call } = require('./helpers');
const User = require('../models/User');
const Setting = require('../models/Setting');
const loginLimit = require('../middleware/loginLimit');

let srv;
let restores = [];
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });
afterEach(() => { restores.forEach((r) => r()); restores = []; loginLimit.resetAll(); });

test('UT-AUTH-01: Đăng nhập thiếu mật khẩu -> 400', async () => {
    const r = await call(srv.url, 'POST', '/api/auth/login', { body: { username: 'admin' } });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /tên đăng nhập và mật khẩu/);
});

test('UT-AUTH-02: Sai mật khẩu -> 401, không lộ tài khoản có tồn tại hay không', async () => {
    const hash = await bcrypt.hash('dung-mat-khau', 4);
    restores.push(stub(User, 'findOne', ({ username }) => query(username === 'admin'
        ? { _id: '64b000000000000000000001', username: 'admin', password: hash, fullName: 'Quản lý', role: 'Admin' }
        : null)));

    const wrongPass = await call(srv.url, 'POST', '/api/auth/login', { body: { username: 'admin', password: 'sai' } });
    const noUser = await call(srv.url, 'POST', '/api/auth/login', { body: { username: 'khong-co', password: 'sai' } });
    assert.equal(wrongPass.status, 401);
    assert.equal(noUser.status, 401);
    assert.equal(wrongPass.body.error, noUser.body.error);
});

test('UT-AUTH-03: Đăng nhập đúng -> 200, token mang đúng vai trò, không trả mật khẩu', async () => {
    const hash = await bcrypt.hash('dung-mat-khau', 4);
    restores.push(stub(User, 'findOne', () => query(
        { _id: '64b000000000000000000002', username: 'cskh01', password: hash, fullName: 'Nhân viên A', role: 'Staff' },
    )));
    const r = await call(srv.url, 'POST', '/api/auth/login', { body: { username: ' cskh01 ', password: 'dung-mat-khau' } });
    assert.equal(r.status, 200);
    assert.equal(r.body.user.role, 'Staff');
    assert.equal(r.body.user.password, undefined);
    const payload = JSON.parse(Buffer.from(r.body.token.split('.')[1], 'base64url').toString());
    assert.equal(payload.role, 'Staff');
    assert.ok(payload.exp - payload.iat <= 24 * 60 * 60, 'token sống tối đa 1 ngày');
});

test('UT-AUTH-04: Gọi API không có token -> 401', async () => {
    const r = await call(srv.url, 'GET', '/api/customers?region=vn');
    assert.equal(r.status, 401);
});

test('UT-AUTH-05: Token hết hạn hoặc ký bằng khóa khác -> 401', async () => {
    const expired = tokenFor('Admin', { expiresIn: -10 });
    const forged = require('jsonwebtoken').sign({ id: 'x', role: 'Admin' }, 'khoa-khac-hoan-toan-1234567');
    assert.equal((await call(srv.url, 'GET', '/api/settings', { token: expired })).status, 401);
    assert.equal((await call(srv.url, 'GET', '/api/settings', { token: forged })).status, 401);
});

test('UT-AUTH-06: Vai trò ngoài Admin/Staff (ví dụ hội viên) -> 403', async () => {
    const r = await call(srv.url, 'GET', '/api/customers?region=vn', { token: tokenFor('Member') });
    assert.equal(r.status, 403);
});

test('UT-AUTH-07: Staff gọi API chỉ dành cho Admin -> 403 (cài đặt, tạo tài khoản, cập nhật đánh giá, xóa)', async () => {
    const staff = tokenFor('Staff');
    const cases = [
        ['PUT', '/api/settings', { region: 'vn', staffMonthlyBudget: 1 }],
        ['POST', '/api/auth/register', { username: 'x', password: '123456', fullName: 'X' }],
        ['GET', '/api/auth/users'],
        ['POST', '/api/customers/rescore', { region: 'vn' }],
        ['DELETE', '/api/customers/64b000000000000000000009'],
        ['POST', '/api/offers/send', { region: 'vn' }],
    ];
    for (const [method, path, body] of cases) {
        const r = await call(srv.url, method, path, { token: staff, body });
        assert.equal(r.status, 403, `${method} ${path}`);
    }
});

test('UT-AUTH-08: Tạo tài khoản với mật khẩu dưới 6 ký tự hoặc vai trò lạ -> 400', async () => {
    const admin = tokenFor('Admin');
    const short = await call(srv.url, 'POST', '/api/auth/register', { token: admin, body: { username: 'nv2', password: '123', fullName: 'NV 2' } });
    const badRole = await call(srv.url, 'POST', '/api/auth/register', { token: admin, body: { username: 'nv2', password: '123456', fullName: 'NV 2', role: 'Member' } });
    assert.equal(short.status, 400);
    assert.equal(badRole.status, 400);
});

test('UT-AUTH-09: Admin không tự xóa tài khoản đang đăng nhập -> 400', async () => {
    const id = '64b0000000000000000000aa';
    const r = await call(srv.url, 'DELETE', `/api/auth/users/${id}`, { token: tokenFor('Admin', { id }) });
    assert.equal(r.status, 400);
});

test('UT-SET-01: Hạn mức tháng âm hoặc không phải số -> 400; hợp lệ -> làm tròn và lưu', async () => {
    const admin = tokenFor('Admin');
    const neg = await call(srv.url, 'PUT', '/api/settings', { token: admin, body: { region: 'vn', staffMonthlyBudget: -5 } });
    const text = await call(srv.url, 'PUT', '/api/settings', { token: admin, body: { region: 'vn', staffMonthlyBudget: 'abc' } });
    assert.equal(neg.status, 400);
    assert.equal(text.status, 400);

    let saved;
    restores.push(stub(Setting, 'findOneAndUpdate', (filter, update) => {
        saved = { filter, update };
        return query({ region: filter.region, staffMonthlyBudget: update.$set.staffMonthlyBudget, updatedBy: update.$set.updatedBy });
    }));
    const ok = await call(srv.url, 'PUT', '/api/settings', { token: admin, body: { region: 'vn', staffMonthlyBudget: 1500000.6 } });
    assert.equal(ok.status, 200);
    assert.equal(saved.update.$set.staffMonthlyBudget, 1500001);
    assert.equal(ok.body.setting.currency, 'VND');
});

test('UT-SEC-01: Thị trường lạ trong tham số -> 400, không truy vấn', async () => {
    const r = await call(srv.url, 'GET', '/api/settings?region=jp', { token: tokenFor('Staff') });
    assert.equal(r.status, 400);
});

test('UT-SEC-04: Tiêm toán tử MongoDB vào tên đăng nhập ({"$ne": null}) -> bị ép thành chuỗi, 401', async () => {
    let filterSeen;
    restores.push(stub(User, 'findOne', (filter) => { filterSeen = filter; return query(null); }));
    const r = await call(srv.url, 'POST', '/api/auth/login', { body: { username: { $ne: null }, password: { $ne: null } } });
    assert.equal(r.status, 401);
    assert.equal(typeof filterSeen.username, 'string');
});

test('UT-SEC-02: Body JSON sai định dạng -> 400 dạng JSON; quá 4 MB -> 413 dạng JSON', async () => {
    const bad = await call(srv.url, 'POST', '/api/auth/login', { raw: '{"username": "admin",' });
    assert.equal(bad.status, 400);
    assert.ok(bad.body && bad.body.error, 'trả JSON có error');

    const big = await call(srv.url, 'POST', '/api/auth/login', { raw: JSON.stringify({ pad: 'x'.repeat(4.2 * 1024 * 1024) }) });
    assert.equal(big.status, 413);
    assert.ok(big.body && big.body.error);
});

test('UT-SEC-03: /api/health khi chưa có kết nối DB -> 503 "degraded", không làm sập server', async () => {
    const r = await call(srv.url, 'GET', '/api/health');
    assert.equal(r.status, 503);
    assert.deepEqual(r.body, { status: 'degraded', mongo: 'disconnected' });
});

test('UT-SEC-05: Sai mật khẩu 10 lần -> lần 11 bị chặn 429 (kể cả đúng mật khẩu); tên khác vẫn thử được', async () => {
    const hash = await bcrypt.hash('dung-mat-khau', 4);
    let lookups = 0;
    restores.push(stub(User, 'findOne', ({ username }) => {
        lookups += 1;
        return query(username === 'admin' ? { _id: '64b000000000000000000001', username, password: hash, fullName: 'A', role: 'Admin' } : null);
    }));
    for (let i = 0; i < loginLimit.MAX_PER_USER; i += 1) {
        const r = await call(srv.url, 'POST', '/api/auth/login', { body: { username: 'admin', password: `sai-${i}` } });
        assert.equal(r.status, 401);
    }
    const before = lookups;
    const blocked = await call(srv.url, 'POST', '/api/auth/login', { body: { username: ' ADMIN ', password: 'dung-mat-khau' } });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.retryAfterMinutes, 15);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    assert.equal(lookups, before, 'bị chặn thì không tra DB, không so mật khẩu');

    const other = await call(srv.url, 'POST', '/api/auth/login', { body: { username: 'nguoi-khac', password: 'sai' } });
    assert.equal(other.status, 401);
});

test('UT-SEC-06: Đăng nhập đúng xóa bộ đếm sai của tài khoản đó', async () => {
    const hash = await bcrypt.hash('dung-mat-khau', 4);
    restores.push(stub(User, 'findOne', () => query({ _id: '64b000000000000000000001', username: 'admin', password: hash, fullName: 'A', role: 'Admin' })));
    const login = (password) => call(srv.url, 'POST', '/api/auth/login', { body: { username: 'admin', password } });
    for (let i = 0; i < loginLimit.MAX_PER_USER - 1; i += 1) assert.equal((await login('sai')).status, 401);
    assert.equal((await login('dung-mat-khau')).status, 200);
    for (let i = 0; i < loginLimit.MAX_PER_USER - 1; i += 1) assert.equal((await login('sai')).status, 401);
    assert.equal((await login('dung-mat-khau')).status, 200);
});

test('UT-SEC-07: Phản hồi API có header bảo mật, không lộ X-Powered-By', async () => {
    const r = await call(srv.url, 'GET', '/api/health');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(r.headers.get('x-frame-options'));
    assert.ok(r.headers.get('content-security-policy'));
    assert.equal(r.headers.get('x-powered-by'), null);
});

test('UT-SEC-08: 30 lần sai gửi cùng lúc -> chỉ tối đa 10 lần được thử, còn lại 429', async () => {
    const hash = await bcrypt.hash('dung-mat-khau', 4);
    restores.push(stub(User, 'findOne', () => query({ _id: '64b000000000000000000001', username: 'admin', password: hash, fullName: 'A', role: 'Admin' })));
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) =>
        call(srv.url, 'POST', '/api/auth/login', { body: { username: 'admin', password: `sai-${i}` } })));
    const tried = results.filter((r) => r.status === 401).length;
    const blocked = results.filter((r) => r.status === 429).length;
    assert.ok(tried <= loginLimit.MAX_PER_USER, `chỉ được thử tối đa ${loginLimit.MAX_PER_USER}, thực tế ${tried}`);
    assert.equal(tried + blocked, 30);
});

test('UT-SEC-09: Nhiều nhân viên đăng nhập đúng từ cùng một IP không bị chặn', async () => {
    const hash = await bcrypt.hash('dung-mat-khau', 4);
    restores.push(stub(User, 'findOne', ({ username }) => query({ _id: '64b000000000000000000001', username, password: hash, fullName: 'NV', role: 'Staff' })));
    for (let i = 0; i < loginLimit.MAX_PER_IP + 5; i += 1) {
        const r = await call(srv.url, 'POST', '/api/auth/login', { body: { username: `nv${i}`, password: 'dung-mat-khau' } });
        assert.equal(r.status, 200, `lần ${i + 1}`);
    }
});
