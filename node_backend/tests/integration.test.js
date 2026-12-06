/**
 * Tích hợp Node <-> Flask (cần Flask chạy ở http://127.0.0.1:5000, hoặc đặt TEST_FLASK_URL).
 * MongoDB vẫn là dữ liệu giả: "Cập nhật đánh giá" chạy thật qua mô hình nhưng lệnh ghi bị chặn lại để kiểm tra.
 * Flask không chạy -> các test này được đánh dấu bỏ qua (skip), không báo lỗi.
 */
const { test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, tokenFor, query, stub, call, flaskUp } = require('./helpers');
const Customer = require('../models/Customer');

let srv;
let up = false;
let restores = [];
before(async () => { srv = await startServer(); up = await flaskUp(); });
after(async () => { await srv.close(); });
afterEach(() => { restores.forEach((r) => r()); restores = []; });

/** Hội viên giả, số liệu trong khoảng thường gặp của thị trường VN */
const fakeMembers = (n) => Array.from({ length: n }, (_, i) => {
    const plan = [1, 3, 6, 12][i % 4];
    const total = 0.5 + (i % 7) * 0.5;
    return {
        _id: `64b${String(i).padStart(21, '0')}`,
        fullName: `Hội viên thử ${i + 1}`,
        Contract_period: plan,
        Month_to_end_contract: i % (plan + 1),
        Lifetime: i % 24,
        Age: 18 + (i % 40),
        Avg_class_frequency_total: total,
        Avg_class_frequency_current_month: Math.max(0, total - (i % 3) * 0.6),
        Avg_additional_charges_total: 50 + (i % 10) * 40,
        prediction: { risk_level: i % 2 ? 'Thấp' : 'Trung bình' },
    };
});

test('IT-RISK-01: Đánh giá nhanh qua Node -> Flask: điểm 0-100 và mức khớp ngưỡng 70/50 trên điểm hiển thị', async (t) => {
    if (!up) return t.skip('Flask không chạy hoặc từ chối khóa');
    const r = await call(srv.url, 'POST', '/api/predict', {
        token: tokenFor('Staff'),
        body: { region: 'vn', lang: 'vi', Contract_period: 1, Month_to_end_contract: 0, Lifetime: 1, Age: 22,
            Avg_class_frequency_total: 2.5, Avg_class_frequency_current_month: 0.5, Avg_additional_charges_total: 60 },
    });
    assert.equal(r.status, 200);
    const p = r.body.probability_percent;
    assert.ok(p >= 0 && p <= 100);
    const score = Math.round(p);   // điểm giao diện hiển thị (scoreOf trong react_frontend/src/lib/risk.js)
    const expected = score >= 70 ? 'Cao' : score >= 50 ? 'Trung bình' : 'Thấp';
    assert.equal(r.body.risk_level, expected);
    assert.ok(Array.isArray(r.body.reasons));
});

test('IT-RISK-02: Lỗi dữ liệu từ Flask (thiếu cột) được trả nguyên mã 422 và câu lỗi tiếng Việt', async (t) => {
    if (!up) return t.skip('Flask không chạy hoặc từ chối khóa');
    const r = await call(srv.url, 'POST', '/api/predict', { token: tokenFor('Staff'), body: { region: 'vn', lang: 'vi', Age: 30 } });
    assert.equal(r.status, 422);
    assert.match(r.body.error, /^Thiếu/);
});

test('IT-RISK-03: Cập nhật đánh giá 500 hội viên: chấm đủ, ghi lịch sử, đếm "mới lên Nguy cơ cao", dưới 300 giây', async (t) => {
    if (!up) return t.skip('Flask không chạy hoặc từ chối khóa');
    const members = fakeMembers(500);
    const writes = [];
    restores.push(stub(Customer, 'find', () => query(members)));
    restores.push(stub(Customer, 'bulkWrite', async (ops) => { writes.push(...ops); return { modifiedCount: ops.length }; }));

    const started = Date.now();
    const r = await call(srv.url, 'POST', '/api/customers/rescore', { token: tokenFor('Admin'), body: { region: 'vn' } });
    const seconds = (Date.now() - started) / 1000;
    t.diagnostic(`rescore 500 hội viên: ${seconds.toFixed(2)} giây`);

    assert.equal(r.status, 200);
    assert.equal(r.body.total, 500);
    assert.equal(r.body.scored + r.body.failed, 500);
    assert.equal(writes.length, r.body.scored);
    const c = r.body.counts;
    assert.equal(c['Cao'] + c['Trung bình'] + c['Thấp'], r.body.scored);

    const expectedNewlyHigh = writes.filter((w) => {
        const before = members.find((m) => m._id === w.updateOne.filter._id).prediction.risk_level;
        return w.updateOne.update.$set.prediction.risk_level === 'Cao' && before !== 'Cao';
    }).length;
    assert.equal(r.body.newlyHigh, expectedNewlyHigh);
    assert.equal(writes[0].updateOne.update.$push.predictionHistory.$slice, -50);   // giữ tối đa 50 lần
    assert.ok(seconds < 300, `phải dưới 300 giây (giới hạn Vercel Hobby), đo được ${seconds}`);
});

test('IT-RISK-04: Flask không phản hồi -> thử lại 1 lần rồi trả 503 có câu báo rõ ràng, không treo', () => {
    // Chạy utils/ai trong tiến trình riêng, trỏ FLASK_URL tới một cổng đóng (lỗi kết nối ngay)
    const { execFileSync } = require('node:child_process');
    const script = `require('./utils/ai').callFlask('get', '/health')
        .then(() => console.log('OK'))
        .catch((e) => console.log(JSON.stringify({ status: e.status, message: e.message })));`;
    const started = Date.now();
    const out = execFileSync(process.execPath, ['-e', script], {
        cwd: require('node:path').join(__dirname, '..'),
        env: { ...process.env, FLASK_URL: 'http://127.0.0.1:1' },
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
    });
    const err = JSON.parse(out.trim().split(/\r?\n/).pop());
    assert.equal(err.status, 503);
    assert.match(err.message, /tạm thời không phản hồi/);
    assert.ok(Date.now() - started < 15000, 'không treo');
});
