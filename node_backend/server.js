// Nạp biến môi trường từ .env TRƯỚC mọi require khác (middleware/auth.js cần JWT_SECRET ngay khi nạp)
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const { verifyToken, requireStaff } = require('./middleware/auth');
const authRoutes = require('./routes/auth');           // Đăng nhập + tài khoản Admin/Staff
const customerRoutes = require('./routes/customer');   // Hội viên, đánh giá nguy cơ, chăm sóc
const predictRoutes = require('./routes/predict');     // Đánh giá nhanh không lưu (cần đăng nhập)
const offerRoutes = require('./routes/offers');        // Ưu đãi giữ chân
const settingRoutes = require('./routes/settings');    // Cài đặt theo thị trường
const { wakeFlask } = require('./utils/ai');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

if (!process.env.MONGODB_URI) {
    console.error('❌ Thiếu MONGODB_URI trong node_backend/.env. Xem node_backend/.env.example.');
    process.exit(1);
}

// CORS: CORS_ORIGIN trống -> cho phép mọi nơi (chạy local); có giá trị -> chỉ các tên miền đó
const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: '5mb' })); // đủ cho "Lưu tất cả" vài nghìn dòng CSV

// Kết nối Database
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('✅ Đã kết nối thành công tới MongoDB Atlas!'))
    .catch((error) => {
        console.error('❌ Lỗi kết nối MongoDB Atlas:', error.message);
        process.exit(1);
    });

// Kiểm tra server còn sống (dùng khi triển khai / mở trước buổi bảo vệ)
app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Gắn các API vào hệ thống
// Phần mềm nội bộ: mọi API (trừ đăng nhập) yêu cầu tài khoản Admin hoặc Staff
app.use('/api/auth', authRoutes);
app.use('/api/customers', verifyToken, requireStaff, customerRoutes);
app.use('/api/predict', verifyToken, requireStaff, predictRoutes);
app.use('/api/offers', verifyToken, requireStaff, offerRoutes);
app.use('/api/settings', verifyToken, requireStaff, settingRoutes);

app.listen(PORT, () => {
    console.log(`🚀 Server Node.js đang chạy ở cổng ${PORT}`);
    console.log(allowedOrigins.length ? `🔒 CORS chỉ cho phép: ${allowedOrigins.join(', ')}` : '🔓 CORS: cho phép mọi nơi (chạy local)');
    // Trên Render gói miễn phí, Node và Flask cùng ngủ: Node vừa thức thì đánh thức luôn Flask
    wakeFlask();
});