/**
 * ĐO TẢI Ở MÁY (Node -> Flask). Không đọc/ghi MongoDB Atlas: dùng chung cách giả DB với test tự động.
 * Cần Flask chạy ở http://127.0.0.1:5000 (hoặc đặt TEST_FLASK_URL).
 * Chạy: cd node_backend && node tests/perf/load.js
 *
 * Kịch bản:
 *  P1  Đánh giá nhanh 1 hội viên: 1.000 request, 20 request song song -> p50 / p95 / p99, lỗi
 *  P2  Cập nhật đánh giá cả thị trường: 500, 2.000 và 5.000 hội viên -> thời gian (giới hạn Vercel Hobby 300 giây)
 *  P3  Đăng nhập dồn dập: 50 request song song -> thời gian (bcrypt là phần tốn CPU nhất)
 */
const bcrypt = require('bcryptjs');
const { startServer, tokenFor, query, stub, call, flaskUp } = require('../helpers');
const Customer = require('../../models/Customer');
const User = require('../../models/User');

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];

const member = (i) => {
    const plan = [1, 3, 6, 12][i % 4];
    const total = 0.5 + (i % 7) * 0.5;
    return {
        _id: `64b${String(i).padStart(21, '0')}`, fullName: `Hội viên ${i}`, Contract_period: plan,
        Month_to_end_contract: i % (plan + 1), Lifetime: i % 24, Age: 18 + (i % 40),
        Avg_class_frequency_total: total, Avg_class_frequency_current_month: Math.max(0, total - (i % 3) * 0.6),
        Avg_additional_charges_total: 50 + (i % 10) * 40, prediction: { risk_level: 'Thấp' },
    };
};

const run = async () => {
    if (!(await flaskUp())) {
        console.error('Flask chưa chạy ở', process.env.FLASK_URL);
        process.exit(1);
    }
    const srv = await startServer();
    const staff = tokenFor('Staff');
    const admin = tokenFor('Admin');
    const out = {};

    // P1
    const body = { region: 'vn', lang: 'vi', Contract_period: 3, Month_to_end_contract: 1, Lifetime: 3, Age: 25,
        Avg_class_frequency_total: 2, Avg_class_frequency_current_month: 1, Avg_additional_charges_total: 120 };
    await call(srv.url, 'POST', '/api/predict', { token: staff, body });   // làm nóng
    const TOTAL = 1000;
    const CONCURRENCY = 20;
    const times = [];
    let errors = 0;
    let next = 0;
    const t0 = Date.now();
    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
        while (next < TOTAL) {
            next += 1;
            const s = performance.now();
            const r = await call(srv.url, 'POST', '/api/predict', { token: staff, body });
            times.push(performance.now() - s);
            if (r.status !== 200) errors += 1;
        }
    }));
    const wall = (Date.now() - t0) / 1000;
    times.sort((a, b) => a - b);
    out.P1 = {
        requests: TOTAL, concurrency: CONCURRENCY, errors,
        p50_ms: +pct(times, 50).toFixed(1), p95_ms: +pct(times, 95).toFixed(1), p99_ms: +pct(times, 99).toFixed(1),
        max_ms: +times[times.length - 1].toFixed(1), throughput_rps: +(TOTAL / wall).toFixed(1),
    };

    // P2
    out.P2 = [];
    for (const n of [500, 2000, 5000]) {
        const members = Array.from({ length: n }, (_, i) => member(i));
        let written = 0;
        const r1 = stub(Customer, 'find', () => query(members));
        const r2 = stub(Customer, 'bulkWrite', async (ops) => { written += ops.length; });
        const s = Date.now();
        const r = await call(srv.url, 'POST', '/api/customers/rescore', { token: admin, body: { region: 'vn' } });
        out.P2.push({ members: n, status: r.status, scored: r.body?.scored, written, seconds: +((Date.now() - s) / 1000).toFixed(2) });
        r1(); r2();
    }

    // P3
    const hash = await bcrypt.hash('mat-khau-thu', 10);   // cùng độ khó với routes/auth.js
    const r3 = stub(User, 'findOne', () => query({ _id: '64b000000000000000000001', username: 'a', password: hash, fullName: 'A', role: 'Admin' }));
    const s3 = Date.now();
    const logins = await Promise.all(Array.from({ length: 50 }, () => call(srv.url, 'POST', '/api/auth/login', { body: { username: 'a', password: 'mat-khau-thu' } })));
    out.P3 = { requests: 50, ok: logins.filter((r) => r.status === 200).length, seconds: +((Date.now() - s3) / 1000).toFixed(2) };
    r3();

    await srv.close();
    console.log(JSON.stringify(out, null, 2));
};

run().catch((e) => { console.error(e); process.exit(1); });
