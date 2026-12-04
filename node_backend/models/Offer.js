const mongoose = require('mongoose');

/**
 * NHẬT KÝ ƯU ĐÃI GIỮ CHÂN
 * Mỗi mã cấp cho 1 hội viên = 1 document.
 * Phòng tập tự gửi mã cho hội viên (sao chép nội dung gửi Zalo/SMS hoặc áp dụng tại quầy) -> channel 'manual'.
 * kind: 'batch' = Admin tạo theo đợt có ngân sách; 'single' = nhân viên tạo cho 1 hội viên trong hạn mức tháng;
 *       'manager' = quản lý tạo cho 1 hội viên (không tính vào hạn mức nhân viên).
 */
const offerSchema = new mongoose.Schema({
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    region: { type: String, enum: ['vn', 'global'], required: true },
    fullName: { type: String },

    // Tình trạng nguy cơ LÚC TẠO
    risk_level: { type: String },
    probability_percent: { type: Number },

    // Nội dung ưu đãi
    Contract_period: { type: Number },
    currency: { type: String, enum: ['VND', 'USD'] },
    plan_price: { type: Number },
    discount_percent: { type: Number },
    discount_amount: { type: Number },           // = chi phí ưu đãi của phòng tập
    final_price: { type: Number },
    code: { type: String, required: true, unique: true },
    valid_days: { type: Number },
    expires_at: { type: Date },

    kind: { type: String, enum: ['batch', 'single', 'manager'], default: 'batch' },
    channel: { type: String, default: 'manual' },   // bản cũ: 'portal'
    status: { type: String, enum: ['sent', 'failed'], default: 'sent' },
    error: { type: String },
    message: { type: String },                   // nội dung để nhân viên sao chép gửi hội viên
    batch_id: { type: String, index: true },
    sent_by: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Offer', offerSchema);
