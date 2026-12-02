const mongoose = require('mongoose');

/**
 * CÀI ĐẶT THEO THỊ TRƯỜNG (Admin chỉnh trong trang Cài đặt)
 * - staffMonthlyBudget: hạn mức chi phí ưu đãi giữ chân mà nhân viên được tự tạo trong 1 tháng
 *   (VND: đồng, USD: đô). 0 = nhân viên không được tự tạo mã.
 */
const settingSchema = new mongoose.Schema({
    region: { type: String, enum: ['vn', 'global'], required: true, unique: true },
    staffMonthlyBudget: { type: Number, default: 0, min: 0 },
    updatedBy: { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Setting', settingSchema);
