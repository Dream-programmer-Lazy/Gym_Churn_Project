const mongoose = require('mongoose');

// Một yếu tố ảnh hưởng tới nguy cơ (Flask trả về dạng có cấu trúc -> frontend tự viết câu VI/EN)
const factorSchema = new mongoose.Schema({
    field: { type: String },        // Age | Contract_period | Month_to_end_contract | Lifetime | Group_visits | frequency_trend
    state: { type: String },        // low | high | down | up | stable_low | stable_high
    value: { type: Number },        // giá trị của hội viên (đơn vị mô hình)
    mean: { type: Number },         // trung bình thị trường (đơn vị mô hình)
    total: { type: Number },        // chỉ frequency_trend: tần suất trung bình từ khi đăng ký
    impact: { type: Number },
}, { _id: false });

// Một lần đánh giá (dùng cho cả kết quả hiện tại và lịch sử)
const predictionSchema = new mongoose.Schema({
    probability_percent: { type: Number, default: 0 },
    risk_level: {
        type: String,
        enum: ['Thấp', 'Trung bình', 'Cao', 'Chưa dự báo'],   // khóa ổn định; giao diện hiển thị Ổn định / Cần lưu ý / Nguy cơ cao
        default: 'Chưa dự báo'
    },
    model_used: { type: String, default: 'Chưa xác định' },   // chỉ lưu nội bộ, không hiển thị
    model_type: { type: String },
    region: { type: String, enum: ['vn', 'global'] },
    model_version: { type: String },
    reasons: [{ type: String }],                              // câu tiếng Việt (bản cũ), giữ để tương thích
    warnings: [{ type: String }],
    factors: { type: [factorSchema], default: undefined },     // yếu tố làm TĂNG nguy cơ (tối đa 3)
    protective: { type: [factorSchema], default: undefined },  // yếu tố làm GIẢM nguy cơ (tối đa 3)
    flags: { type: [{ field: String, code: String, _id: false }], default: undefined }, // số liệu bất thường
    last_predicted_at: { type: Date }
}, { _id: false });

// Trạng thái chăm sóc (Priority Outreach)
const OUTREACH_STATUSES = ['none', 'contacted', 'scheduled', 'renewed', 'no_response'];
const outreachEntrySchema = new mongoose.Schema({
    status: { type: String, enum: OUTREACH_STATUSES },
    note: { type: String, maxlength: 1000 },
    by: { type: String },
    at: { type: Date, default: Date.now },
}, { _id: false });

const customerSchema = new mongoose.Schema({
    status: {
        type: String,
        enum: ['Đang hoạt động', 'Hết hạn'],
        default: 'Đang hoạt động'
    },

    // --- THÔNG TIN ĐỊNH DANH ---
    fullName: { type: String, required: true },
    actualPhoneNumber: { type: String },

    // --- NHÂN VIÊN PHỤ TRÁCH (tài khoản Staff). null = chưa giao. Staff chỉ thấy hội viên của mình. ---
    // Không khai báo index mới để Mongoose không tự tạo index trên Atlas khi khởi động.
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    // --- THỊ TRƯỜNG (quyết định dùng vn_model.pkl hay global_model.pkl) ---
    region: { type: String, enum: ['vn', 'global'], default: 'vn' },

    // --- 7 CHỈ SỐ ĐẦU VÀO ---
    Contract_period: { type: Number, required: true },
    // 0 = không tham gia lớp tập nhóm, 1 = có. KHÔNG đặt mặc định: hồ sơ cũ thiếu cột này sẽ được báo "Thiếu"
    // khi đánh giá lại, thay vì âm thầm coi là 0 (xem scripts/them_group_visits.js).
    Group_visits: { type: Number, min: 0, max: 1 },
    Age: { type: Number, required: true },
    // Cột của mô hình cũ (trước 12/2026), không còn dùng để đánh giá. Giữ để không mất dữ liệu đã nhập.
    Avg_additional_charges_total: { type: Number },
    Month_to_end_contract: { type: Number, default: 0 },
    Lifetime: { type: Number, default: 0 },
    Avg_class_frequency_total: { type: Number, default: 0 },
    Avg_class_frequency_current_month: { type: Number, default: 0 },

    // --- KẾT QUẢ ĐÁNH GIÁ GẦN NHẤT + LỊCH SỬ (tối đa 50 lần) ---
    prediction: { type: predictionSchema, default: () => ({}) },
    predictionHistory: { type: [predictionSchema], default: [] },

    // --- CHĂM SÓC ---
    outreach: {
        status: { type: String, enum: OUTREACH_STATUSES, default: 'none' },
        updatedAt: { type: Date },
        updatedBy: { type: String },
    },
    outreachLog: { type: [outreachEntrySchema], default: [] },   // tối đa 100 dòng gần nhất
}, { timestamps: true, strict: true });

customerSchema.index({ region: 1, status: 1, 'prediction.risk_level': 1 });
customerSchema.index({ status: 1 });

module.exports = mongoose.model('Customer', customerSchema);
module.exports.OUTREACH_STATUSES = OUTREACH_STATUSES;
