/**
 * Dùng chung cho các file test của Node API.
 *
 * AN TOÀN DỮ LIỆU: test KHÔNG kết nối MongoDB Atlas.
 * - Đặt biến môi trường giả TRƯỚC khi nạp server.js (dotenv không ghi đè biến đã có).
 * - Thay mongoose.connect bằng hàm rỗng: mọi request đi qua bước "chờ kết nối DB" mà không mở kết nối thật.
 * - Từng test tự thay các hàm đọc/ghi của model (find, findOne, bulkWrite...) bằng dữ liệu giả.
 */
process.env.JWT_SECRET = 'test-secret-for-automated-tests-only';
process.env.MONGODB_URI = 'mongodb://test.invalid/powergym-test';
process.env.FLASK_URL = process.env.TEST_FLASK_URL || 'http://127.0.0.1:5000';
// Flask ở máy bật AI_API_KEY thì đặt cùng khóa vào TEST_AI_API_KEY khi chạy test (không đọc từ .env)
process.env.AI_API_KEY = process.env.TEST_AI_API_KEY || '';
process.env.CORS_ORIGIN = '';
process.env.AUTO_RESCORE = 'off';   // test không tự chấm lại theo phiên bản (utils/rescore.js; mặc định đã tắt, ghi rõ cho chắc)

const mongoose = require('mongoose');

mongoose.connect = async () => mongoose;   // không bao giờ mở kết nối thật

// Ẩn dòng log "Đã kết nối ... Atlas" của server.js: trong test không có kết nối thật, dòng đó gây hiểu nhầm
const log = console.log;
console.log = (...args) => { if (!String(args[0]).includes('MongoDB Atlas')) log(...args); };

const jwt = require('jsonwebtoken');
const app = require('../server');

/** Mở server ở một cổng ngẫu nhiên, trả về { url, close } */
const startServer = () => new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        resolve({ url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) });
    });
});

/** Token giống token do /api/auth/login tạo ra */
const tokenFor = (role, opts = {}) => jwt.sign(
    { id: opts.id || '64b000000000000000000001', role, fullName: opts.fullName || `Test ${role}` },
    process.env.JWT_SECRET,
    { expiresIn: opts.expiresIn || '1h' },
);

/** Giả một Query của Mongoose: gọi được .select().sort().limit().lean() và await được */
const query = (result) => {
    const q = {
        select: () => q, sort: () => q, limit: () => q, lean: () => q, populate: () => q,
        then: (ok, fail) => Promise.resolve(typeof result === 'function' ? result() : result).then(ok, fail),
        catch: (fail) => Promise.resolve(result).catch(fail),
    };
    return q;
};

/** Thay tạm một hàm của model; trả về hàm để khôi phục */
const stub = (obj, name, impl) => {
    const original = obj[name];
    obj[name] = impl;
    return () => { obj[name] = original; };
};

/** Gửi request JSON, trả về { status, body } */
const call = async (base, method, path, { token, body, raw, headers = {} } = {}) => {
    const res = await fetch(`${base}${path}`, {
        method,
        headers: {
            ...(body !== undefined || raw !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...headers,
        },
        body: raw !== undefined ? raw : (body !== undefined ? JSON.stringify(body) : undefined),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* không phải JSON */ }
    return { status: res.status, body: json, text, headers: res.headers };
};

/**
 * Flask có đang chạy VÀ nhận khóa của test không (test tích hợp sẽ bỏ qua nếu không).
 * Gọi /model-info thay vì /health vì /health không cần khóa.
 */
const flaskUp = async () => {
    try {
        const headers = process.env.AI_API_KEY ? { 'X-AI-Key': process.env.AI_API_KEY } : {};
        const res = await fetch(`${process.env.FLASK_URL}/model-info?region=vn`, { headers, signal: AbortSignal.timeout(3000) });
        if (res.status === 401) {
            console.warn('Flask đang bật AI_API_KEY: đặt TEST_AI_API_KEY bằng khóa đó để chạy test tích hợp. Tạm bỏ qua.');
            return false;
        }
        return res.ok;
    } catch {
        return false;
    }
};

module.exports = { app, mongoose, startServer, tokenFor, query, stub, call, flaskUp };
