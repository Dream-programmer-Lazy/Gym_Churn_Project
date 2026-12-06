/**
 * Quy tắc nghiệp vụ của Node API: ưu đãi giữ chân, hạn mức, luật trùng khi nhập, chăm sóc.
 * Model MongoDB được thay bằng dữ liệu giả, không đọc/ghi Atlas, không gọi Flask.
 */
const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, tokenFor, query, stub, call } = require('./helpers');
const Customer = require('../models/Customer');
const Offer = require('../models/Offer');
const Setting = require('../models/Setting');

let srv;
let restores = [];
before(async () => { srv = await startServer(); });
after(async () => { await srv.close(); });
afterEach(() => { restores.forEach((r) => r()); restores = []; });

const ACTIVE = 'Đang hoạt động';
const member = (id, extra = {}) => ({
    _id: id, fullName: `Hội viên ${id.slice(-2)}`, region: 'vn', status: ACTIVE, Contract_period: 12,
    prediction: { risk_level: 'Cao', probability_percent: 82 }, ...extra,
});
const ID = (n) => `64b0000000000000000000${String(n).padStart(2, '0')}`;

/** Ghi lại các mã ưu đãi "đã tạo" thay vì ghi vào DB */
const captureOffers = () => {
    const created = [];
    restores.push(stub(Offer, 'create', async (doc) => { created.push(doc); return doc; }));
    return created;
};

test('UT-OFR-01: Mức giảm ngoài 5/10/15% hoặc hạn dùng ngoài 7/14/30 ngày -> 400', async () => {
    const t = tokenFor('Staff');
    const d = await call(srv.url, 'POST', '/api/offers/single', { token: t, body: { customerId: ID(1), discountPercent: 50 } });
    const v = await call(srv.url, 'POST', '/api/offers/single', { token: t, body: { customerId: ID(1), validDays: 365 } });
    assert.equal(d.status, 400);
    assert.equal(v.status, 400);
});

test('UT-OFR-02: Nhân viên tạo mã vượt hạn mức tháng còn lại -> 400, không tạo mã', async () => {
    restores.push(stub(Customer, 'findById', () => query(member(ID(1), { Contract_period: 6 }))));
    restores.push(stub(Offer, 'find', () => query([])));
    restores.push(stub(Setting, 'findOne', () => query({ region: 'vn', staffMonthlyBudget: 300000 })));
    restores.push(stub(Offer, 'aggregate', async () => [{ cost: 250000, count: 2 }]));   // còn 50.000đ
    const created = captureOffers();

    // gói 6 tháng 2.500.000đ x 5% = 125.000đ > 50.000đ
    const r = await call(srv.url, 'POST', '/api/offers/single', { token: tokenFor('Staff'), body: { customerId: ID(1), discountPercent: 5 } });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /Hạn mức ưu đãi tháng này còn 50\.000đ/);
    assert.equal(created.length, 0);
});

test('UT-OFR-03: Nhân viên trong hạn mức -> 201, mã GYM-XXXXXX, tính đúng tiền, loại "single"', async () => {
    restores.push(stub(Customer, 'findById', () => query(member(ID(2), { Contract_period: 3, prediction: { risk_level: 'Trung bình', probability_percent: 61 } }))));
    restores.push(stub(Offer, 'find', () => query([])));
    restores.push(stub(Setting, 'findOne', () => query({ region: 'vn', staffMonthlyBudget: 1000000 })));
    restores.push(stub(Offer, 'aggregate', async () => []));
    const created = captureOffers();

    const r = await call(srv.url, 'POST', '/api/offers/single', { token: tokenFor('Staff'), body: { customerId: ID(2), discountPercent: 10, validDays: 14 } });
    assert.equal(r.status, 201);
    assert.equal(created.length, 1);
    const o = created[0];
    assert.match(o.code, /^GYM-[A-HJ-NP-Z2-9]{6}$/);          // không có 0/O/1/I
    assert.equal(o.plan_price, 1350000);
    assert.equal(o.discount_amount, 135000);
    assert.equal(o.final_price, 1215000);
    assert.equal(o.kind, 'single');
    assert.match(o.message, /^Chào/);                             // nội dung tiếng Việt cho thị trường VN
});

test('UT-OFR-04: Admin tạo mã lẻ không bị giới hạn bởi hạn mức nhân viên (loại "manager")', async () => {
    restores.push(stub(Customer, 'findById', () => query(member(ID(3)))));
    restores.push(stub(Offer, 'find', () => query([])));
    restores.push(stub(Setting, 'findOne', () => query({ region: 'vn', staffMonthlyBudget: 0 })));
    restores.push(stub(Offer, 'aggregate', async () => []));
    const created = captureOffers();

    const r = await call(srv.url, 'POST', '/api/offers/single', { token: tokenFor('Admin'), body: { customerId: ID(3), discountPercent: 15 } });
    assert.equal(r.status, 201);
    assert.equal(created[0].kind, 'manager');
});

test('UT-OFR-05: Không tạo mã cho hội viên Ổn định hoặc đã nhận ưu đãi trong 30 ngày', async () => {
    const t = tokenFor('Staff');
    restores.push(stub(Offer, 'find', () => query([{ customer: ID(5) }])));
    const findById = stub(Customer, 'findById', () => query(member(ID(4), { prediction: { risk_level: 'Thấp', probability_percent: 20 } })));
    const healthy = await call(srv.url, 'POST', '/api/offers/single', { token: t, body: { customerId: ID(4) } });
    findById();
    restores.push(stub(Customer, 'findById', () => query(member(ID(5)))));
    const recent = await call(srv.url, 'POST', '/api/offers/single', { token: t, body: { customerId: ID(5) } });
    assert.equal(healthy.status, 400);
    assert.equal(recent.status, 400);
    assert.match(recent.body.error, /30 ngày/);
});

test('UT-OFR-06: Đợt ưu đãi vượt ngân sách -> 400, không gửi ai', async () => {
    restores.push(stub(Customer, 'find', () => query([
        member(ID(11), { Contract_period: 12 }),    // 4.500.000 x 10% = 450.000
        member(ID(12), { Contract_period: 1 }),     //   500.000 x 10% =  50.000
    ])));
    restores.push(stub(Offer, 'find', () => query([])));
    const created = captureOffers();
    const r = await call(srv.url, 'POST', '/api/offers/send', {
        token: tokenFor('Admin'), body: { region: 'vn', customerIds: [ID(11), ID(12)], discountPercent: 10, validDays: 14, budget: 400000 },
    });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /500\.000đ vượt ngân sách 400\.000đ/);
    assert.equal(created.length, 0);
});

test('UT-OFR-07: Đợt ưu đãi kiểm tra lại điều kiện ở server và bỏ qua người không đủ điều kiện', async () => {
    restores.push(stub(Customer, 'find', () => query([
        member(ID(21), { Contract_period: 12 }),
        member(ID(22), { Contract_period: 1 }),
        member(ID(23)),                                                   // đã nhận ưu đãi gần đây
        member(ID(24), { prediction: { risk_level: 'Thấp' } }),          // không còn Nguy cơ cao
        member(ID(25), { region: 'global' }),                             // khác thị trường
    ])));
    restores.push(stub(Offer, 'find', () => query([{ customer: ID(23) }])));
    const created = captureOffers();
    const r = await call(srv.url, 'POST', '/api/offers/send', {
        token: tokenFor('Admin'),
        body: { region: 'vn', customerIds: [ID(21), ID(22), ID(23), ID(24), ID(25), ID(21)], discountPercent: 10, validDays: 7, budget: 600000 },
    });
    assert.equal(r.status, 200);
    assert.equal(r.body.sent.length, 2);
    assert.equal(r.body.skipped.length, 3);
    assert.equal(r.body.totalCost, 500000);
    assert.equal(created.length, 2);
    assert.ok(created.every((o) => o.kind === 'batch' && o.batch_id === created[0].batch_id));
});

test('UT-MEM-01: Thêm hội viên với gói không có ở thị trường -> 400 trước khi gọi AI', async () => {
    const r = await call(srv.url, 'POST', '/api/customers', {
        token: tokenFor('Staff'),
        body: { fullName: 'John Doe', region: 'global', Contract_period: 3, Age: 30, Lifetime: 2, Month_to_end_contract: 1,
            Avg_class_frequency_total: 2, Avg_class_frequency_current_month: 2, Avg_additional_charges_total: 50 },
    });
    assert.equal(r.status, 400);
    assert.match(r.body.error, /Gói 3 tháng không có ở thị trường Quốc tế/);
});

test('UT-MEM-02: Thêm hội viên thiếu họ tên -> 400', async () => {
    const r = await call(srv.url, 'POST', '/api/customers', { token: tokenFor('Staff'), body: { fullName: '   ', region: 'vn' } });
    assert.equal(r.status, 400);
});

test('UT-MEM-03: Sửa hoặc xóa hội viên với ID sai định dạng -> 404 (không phải 500)', async () => {
    const put = await call(srv.url, 'PUT', '/api/customers/abc', { token: tokenFor('Admin'), body: { Age: 30 } });
    const del = await call(srv.url, 'DELETE', '/api/customers/abc', { token: tokenFor('Admin') });
    assert.equal(put.status, 404);
    assert.equal(del.status, 404);
});

test('UT-IMP-01: Lưu hàng loạt có tên trùng (không phân biệt hoa thường, khoảng trắng) -> 409, chưa lưu gì', async () => {
    restores.push(stub(Customer, 'find', () => query([{ _id: ID(31), fullName: 'Nguyễn Văn An', createdAt: new Date() }])));
    let wrote = false;
    restores.push(stub(Customer, 'insertMany', async () => { wrote = true; }));
    restores.push(stub(Customer, 'bulkWrite', async () => { wrote = true; }));

    const r = await call(srv.url, 'POST', '/api/customers/bulk', {
        token: tokenFor('Admin'),
        body: { region: 'vn', rows: [
            { fullName: '  nguyễn   văn AN ', input: {} },
            { fullName: 'Trần Thị B', input: {} },
            { fullName: 'trần thị b', input: {} },
        ] },
    });
    assert.equal(r.status, 409);
    assert.equal(r.body.needsDecision, true);
    assert.equal(r.body.duplicateCount, 2);
    assert.equal(wrote, false);
});

test('UT-IMP-02: onDuplicate khác "update"/"skip" -> 400', async () => {
    const r = await call(srv.url, 'POST', '/api/customers/bulk', {
        token: tokenFor('Admin'), body: { region: 'vn', onDuplicate: 'overwrite', rows: [{ fullName: 'A' }] },
    });
    assert.equal(r.status, 400);
});

test('UT-IMP-03: File CSV thiếu cột bắt buộc -> 400 kèm tên cột dễ đọc', async () => {
    const form = new FormData();
    form.append('region', 'vn');
    form.append('file', new Blob(['Họ tên,Tuổi,Gói tập (tháng)\nAn,25,6\n'], { type: 'text/csv' }), 'thieu-cot.csv');
    const res = await fetch(`${srv.url}/api/customers/upload-csv`, {
        method: 'POST', headers: { Authorization: `Bearer ${tokenFor('Admin')}` }, body: form,
    });
    const body = await res.json();
    assert.equal(res.status, 400);
    assert.match(body.error, /thiếu 5 cột bắt buộc/);
    assert.match(body.error, /Số tháng còn lại/);
});

test('UT-IMP-04: File CSV trên 4 MB -> 413', async () => {
    const form = new FormData();
    form.append('file', new Blob(['a'.repeat(4 * 1024 * 1024 + 10)], { type: 'text/csv' }), 'lon.csv');
    const res = await fetch(`${srv.url}/api/customers/upload-csv`, {
        method: 'POST', headers: { Authorization: `Bearer ${tokenFor('Admin')}` }, body: form,
    });
    assert.equal(res.status, 413);
});

test('UT-IMP-05: Đọc CSV xuất từ Excel tiếng Việt: dấu chấm phẩy, BOM, ngoặc kép, tiêu đề tiếng Việt', () => {
    const { parseCsv } = require('../utils/ai');
    const csv = '﻿Họ tên;Tuổi;Gói tập (tháng);Số tháng còn lại;Số tháng là hội viên;Buổi/tuần trung bình;Buổi/tuần tháng này;Chi tiêu thêm/tháng (nghìn đồng)\r\n'
        + '"Nguyễn Văn An; Q1";25;6;3;4;2,5;1;150\r\n\r\n'
        + 'Trần Thị B;31;12;10;14;3;3;80\r\n';
    const { rows, missingColumns, delimiter } = parseCsv(Buffer.from(csv, 'utf8'));
    assert.equal(delimiter, ';');
    assert.deepEqual(missingColumns, []);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].fullName, 'Nguyễn Văn An; Q1');
    assert.equal(rows[0].Avg_class_frequency_total, '2,5');
    assert.equal(rows[1].__line, 4);                       // số dòng thật trong file (bỏ qua dòng trống)
});

test('UT-CARE-01: Trạng thái chăm sóc không hợp lệ -> 400; id sai định dạng -> 404', async () => {
    const t = tokenFor('Staff');
    const bad = await call(srv.url, 'PATCH', `/api/customers/${ID(41)}/outreach`, { token: t, body: { status: 'called' } });
    const badId = await call(srv.url, 'PATCH', '/api/customers/abc/outreach', { token: t, body: { status: 'contacted' } });
    assert.equal(bad.status, 400);
    assert.equal(badId.status, 404);
});
