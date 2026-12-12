// Nạp biến môi trường từ .env TRƯỚC mọi require khác (middleware/auth.js cần JWT_SECRET ngay khi nạp)
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');

const { verifyToken, requireStaff } = require('./middleware/auth');
const authRoutes = require('./routes/auth');           // Đăng nhập + tài khoản Admin/Staff
const customerRoutes = require('./routes/customer');   // Hội viên, đánh giá nguy cơ, chăm sóc
const predictRoutes = require('./routes/predict');     // Chấm điểm dùng thử, không lưu (công khai, có giới hạn tần suất)
const settingRoutes = require('./routes/settings');    // Cài đặt (phiên bản đánh giá)
const { wakeFlask } = require('./utils/ai');
const { maybeAutoRescore } = require('./utils/rescore');
const { publicLimit } = require('./middleware/publicLimit');

/*
 * Chạy được ở 2 chế độ:
 * - Ở máy: `node server.js` / `npm start` -> tự mở cổng PORT (mặc định 3001).
 * - Trên Vercel: Vercel nạp file này như một module và dùng `app` được xuất ra ở cuối file;
 *   không mở cổng, không tắt tiến trình khi lỗi (tắt tiến trình sẽ làm hỏng cả hàm).
 */
const RUN_LOCAL = require.main === module && !process.env.VERCEL;

const app = express();
const PORT = Number(process.env.PORT) || 3001;

// Trên Vercel, IP thật của người dùng nằm trong header x-forwarded-for (Vercel tự ghi, người dùng không giả được).
// Cần để giới hạn đăng nhập sai đếm theo đúng IP. Ở máy thì giữ mặc định (không tin header này).
if (process.env.VERCEL) app.set('trust proxy', true);

// Header bảo mật chuẩn (chặn nhúng trang, chặn đoán kiểu nội dung, ẩn X-Powered-By...)
app.use(helmet());

// CORS: CORS_ORIGIN trống -> cho phép mọi nơi (chạy local); có giá trị -> chỉ các tên miền đó
const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
// Vercel nhận tối đa 4,5 MB mỗi request: đặt 4 MB để quá cỡ thì app tự báo lỗi rõ ràng
app.use(express.json({ limit: '4mb' }));

/*
 * Kết nối MongoDB dùng chung cho mọi request của cùng một tiến trình.
 * Trên Vercel một tiến trình phục vụ nhiều lần gọi liên tiếp: chỉ kết nối lần đầu, các lần sau dùng lại,
 * để không mở thêm kết nối mới mỗi lần (Atlas giới hạn số kết nối).
 * - Đang kết nối: các request cùng chờ một lần kết nối, không mở thêm.
 * - Kết nối lỗi, hoặc đã kết nối rồi mà sau đó bị ngắt: lần gọi sau kết nối lại.
 */
let connecting = null;
const connectDb = () => {
    if (!process.env.MONGODB_URI) {
        return Promise.reject(new Error('Thiếu MONGODB_URI. Xem node_backend/.env.example.'));
    }
    if (mongoose.connection.readyState === 1) return Promise.resolve();
    if (!connecting) {
        connecting = mongoose.connect(process.env.MONGODB_URI, { maxPoolSize: 5, serverSelectionTimeoutMS: 10000 })
            .then(() => console.log('✅ Đã kết nối thành công tới MongoDB Atlas!'))
            .finally(() => { connecting = null; });
    }
    return connecting;
};

// Kiểm tra server còn sống (dùng khi triển khai / mở trước buổi bảo vệ)
app.get('/api/health', async (req, res) => {
    try {
        await connectDb();
    } catch (error) {
        console.error('❌ Lỗi kết nối MongoDB Atlas:', error.message);
    }
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'degraded', mongo: connected ? 'connected' : 'disconnected' });
});

// Chấm điểm dùng thử (màn Bắt đầu ở trang chủ): KHÔNG cần đăng nhập, KHÔNG đọc / ghi MongoDB.
// Gắn trước bước chờ DB để vẫn chạy được khi Atlas chậm. Giới hạn số lần gọi theo IP (middleware/publicLimit.js).
app.use('/api/predict', publicLimit, predictRoutes);

// Mọi API khác chờ có kết nối DB rồi mới chạy
app.use('/api', async (req, res, next) => {
    try {
        await connectDb();
        next();
    } catch (error) {
        console.error('❌ Lỗi kết nối MongoDB Atlas:', error.message);
        res.status(503).json({ error: 'Chưa kết nối được cơ sở dữ liệu. Vui lòng thử lại sau ít phút.' });
    }
});

// Gắn các API vào hệ thống
// Phần mềm nội bộ: mọi API còn lại (trừ đăng nhập và /api/predict ở trên) yêu cầu tài khoản Admin hoặc Staff
app.use('/api/auth', authRoutes);
app.use('/api/customers', verifyToken, requireStaff, customerRoutes);
app.use('/api/settings', verifyToken, requireStaff, settingRoutes);

// Lỗi khi đọc body (express.json): trả JSON có thông báo rõ ràng thay vì trang lỗi HTML mặc định của Express
app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Dữ liệu gửi lên quá lớn (tối đa 4 MB).' });
    }
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'Dữ liệu gửi lên không đúng định dạng JSON.' });
    }
    return next(err);
});

if (RUN_LOCAL) {
    // Ở máy: thiếu cấu hình hoặc không vào được Atlas thì dừng luôn để thấy lỗi ngay
    connectDb().catch((error) => {
        console.error('❌ Lỗi kết nối MongoDB Atlas:', error.message);
        process.exit(1);
    });
    app.listen(PORT, () => {
        console.log(`🚀 Server Node.js đang chạy ở cổng ${PORT}`);
        console.log(allowedOrigins.length ? `🔒 CORS chỉ cho phép: ${allowedOrigins.join(', ')}` : '🔓 CORS: cho phép mọi nơi (chạy local)');
        // Phiên bản đánh giá mới (đã thay file mô hình) -> tự chấm lại hội viên còn mang phiên bản cũ
        wakeFlask().then(() => connectDb()).then(maybeAutoRescore).catch(() => {});
    });
}

module.exports = app;
