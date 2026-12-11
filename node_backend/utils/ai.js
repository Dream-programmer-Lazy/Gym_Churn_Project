/**
 * TIỆN ÍCH DÙNG CHUNG CHO CÁC ROUTE GỌI AI (Flask)
 * ------------------------------------------------
 * Chỉ còn 1 mô hình: Logistic Regression cân bằng, 7 cột (flask_ai/train_model.py).
 *
 * - FEATURES / pickFeatures : lấy đúng 7 cột của mô hình, KHÔNG tự điền giá trị mặc định
 * - callFlask               : gọi Flask (kèm khóa AI_API_KEY), tự thử lại 1 lần khi Flask chưa phản hồi,
 *                             chuyển lỗi của Flask thành lỗi có mã HTTP rõ ràng
 * - wakeFlask               : chạy ở máy: gọi /health của Flask khi Node khởi động để báo Flask đã sẵn sàng chưa
 * - predictOne / predictBatch : dự báo 1 hội viên / nhiều hội viên (chia lô 1.000 dòng)
 * - toPredictionDoc         : chuẩn hóa kết quả Flask để lưu vào MongoDB
 * - parseCsv                : đọc CSV (dấu , hoặc ; — Excel tiếng Việt hay dùng ;), có ngoặc kép, BOM.
 *                             Chỉ BẮT BUỘC 7 cột; cột thừa (13 cột cũ, fullName, ...) tự bỏ qua.
 * - sendError               : trả lỗi về frontend với đúng mã + thông điệp
 */
const axios = require('axios');

const FLASK_URL = (process.env.FLASK_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
// Khóa dùng chung với Flask (biến AI_API_KEY ở cả hai nơi). Bỏ trống khi chạy local.
const AI_API_KEY = process.env.AI_API_KEY || '';
const AI_HEADERS = AI_API_KEY ? { 'X-AI-Key': AI_API_KEY } : {};
const REGIONS = ['vn', 'global'];
const DEFAULT_REGION = 'vn';
const LANGS = ['vi', 'en'];
const MODEL_TYPE = 'logistic';

// 7 cột của mô hình — trùng thứ tự với flask_ai/train_model.py (12/2026: Group_visits thay chi tiêu thêm)
const FEATURES = [
    'Contract_period',
    'Group_visits',                       // 0 = không tham gia lớp tập nhóm, 1 = có
    'Age',
    'Month_to_end_contract',
    'Lifetime',
    'Avg_class_frequency_total',
    'Avg_class_frequency_current_month',
];
const BINARY_FEATURES = ['Group_visits'];

// Gói tập hợp lệ theo thị trường (giống dữ liệu huấn luyện)
const PLANS = { vn: [1, 3, 6, 12], global: [1, 6, 12] };

class AiError extends Error {
    constructor(status, message, details) {
        super(message);
        this.status = status;
        this.details = details;
    }
}

const normalizeRegion = (value) => {
    const r = String(value || DEFAULT_REGION).trim().toLowerCase();
    if (!REGIONS.includes(r)) throw new AiError(400, `Thị trường không hợp lệ: "${value}". Chỉ chấp nhận: vn, global.`);
    return r;
};

/** Ngôn ngữ của câu lý do / lời khuyên / lỗi. Bỏ trống -> Flask tự chọn theo thị trường (vn: vi, global: en). */
const normalizeLang = (value) => {
    const l = String(value || '').trim().toLowerCase();
    return LANGS.includes(l) ? l : undefined;
};

/**
 * Chuyển 1 giá trị về số. Ô trống -> undefined (để Flask báo "Thiếu ...").
 * Chấp nhận "2,5" (dấu phẩy thập phân kiểu Việt Nam) -> 2.5.
 * KHÔNG dùng `Number(x) || mặc định` vì sẽ biến số 0 hợp lệ thành giá trị mặc định.
 */
const toNumberOrUndefined = (value) => {
    if (value === undefined || value === null) return undefined;
    if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
    const s = String(value).trim();
    if (s === '') return undefined;
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) ? n : s; // giữ chuỗi sai để Flask báo đúng lỗi "phải là số"
};

/**
 * Cột 0/1: nhận thêm chữ trong file CSV ("Có", "Không", "Yes", "No", "true", "false").
 * Chữ khác giữ nguyên để Flask báo lỗi "chỉ nhận 0 hoặc 1".
 */
const YES = ['co', 'yes', 'y', 'true', 'x'];
const NO = ['khong', 'no', 'n', 'false'];
const toBinaryOrUndefined = (value) => {
    if (typeof value === 'string') {
        const k = value.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        if (YES.includes(k)) return 1;
        if (NO.includes(k)) return 0;
    }
    if (typeof value === 'boolean') return value ? 1 : 0;
    return toNumberOrUndefined(value);
};

/** Lấy đúng 7 cột từ một object bất kỳ (req.body, document Mongo, 1 dòng CSV). */
const pickFeatures = (source = {}) => {
    const out = {};
    FEATURES.forEach((f) => {
        out[f] = BINARY_FEATURES.includes(f) ? toBinaryOrUndefined(source[f]) : toNumberOrUndefined(source[f]);
    });
    return out;
};

/** Cột Churn trong file CSV (kết quả thực tế: 1 = đã rời bỏ, 0 = còn tập). Trống / không đọc được -> null. */
const parseChurn = (value) => {
    if (value === undefined || value === null || String(value).trim() === '') return null;
    const v = toBinaryOrUndefined(value);
    return v === 0 || v === 1 ? v : null;
};

// Lỗi kiểu "Flask chưa sẵn sàng": không có phản hồi (từ chối kết nối, hết giờ), hoặc nền tảng chạy Flask báo 502/503/504.
// Flask tự trả 503 kèm { error } (vd. file mô hình cũ / thiếu) là lỗi thật: không thử lại, giữ nguyên thông điệp.
const isWakingUp = (err) => !err.response
    || ([502, 503, 504].includes(err.response.status) && !err.response.data?.error);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Tổng thời gian tối đa ~ 50s + 2s + 60s, vẫn dưới mức chờ 120s của frontend (react_frontend/src/lib/api.js)
const ATTEMPT_TIMEOUTS = [50000, 60000];

/**
 * Gọi Flask. Flask chỉ tính toán, không ghi dữ liệu, nên thử lại an toàn.
 * Lỗi kết nối -> 503; sai khóa AI_API_KEY -> 500 (lỗi cấu hình, KHÔNG trả 401 để frontend không tưởng là hết phiên đăng nhập);
 * lỗi dữ liệu (422) / tham số (400) -> giữ nguyên mã & thông điệp.
 */
const callFlask = async (method, path, data, params) => {
    let lastErr;
    for (let i = 0; i < ATTEMPT_TIMEOUTS.length; i += 1) {
        try {
            const res = await axios({
                method, url: `${FLASK_URL}${path}`, data, params, headers: AI_HEADERS, timeout: ATTEMPT_TIMEOUTS[i],
            });
            return res.data;
        } catch (err) {
            lastErr = err;
            if (!isWakingUp(err) || i === ATTEMPT_TIMEOUTS.length - 1) break;
            console.warn(`⏳ Flask chưa phản hồi (${err.code || err.response?.status}), thử lại sau 2 giây...`);
            await sleep(2000);
        }
    }
    if (lastErr.response && !isWakingUp(lastErr)) {
        const { status } = lastErr.response;
        if (status === 401 || status === 403) {
            console.error('❌ Flask từ chối khóa AI_API_KEY: kiểm tra biến AI_API_KEY ở Node và Flask có giống nhau không.');
            throw new AiError(500, 'Dịch vụ đánh giá chưa được cấu hình đúng. Vui lòng báo quản trị hệ thống.');
        }
        const body = lastErr.response.data || {};
        throw new AiError(status, body.error || 'Dịch vụ đánh giá trả về lỗi.', body.errors);
    }
    throw new AiError(503, 'Dịch vụ đánh giá tạm thời không phản hồi. Vui lòng thử lại sau ít phút.');
};

/** Kiểm tra Flask khi Node vừa khởi động ở máy. Không chặn, không làm Node dừng nếu Flask lỗi. */
const wakeFlask = async () => {
    try {
        await axios.get(`${FLASK_URL}/health`, { timeout: 90000 });
        console.log(`🤖 Flask AI sẵn sàng tại ${FLASK_URL}`);
    } catch (err) {
        console.warn(`⚠️  Chưa gọi được Flask AI tại ${FLASK_URL} (${err.code || err.response?.status || err.message}). Lần đánh giá đầu sẽ thử lại.`);
    }
};

/** Dự báo 1 hội viên. features: object 7 cột (dùng pickFeatures). */
const predictOne = (features, region, lang) =>
    callFlask('post', '/predict', { ...features, region, lang });

/** Gọi /predict-batch theo từng lô để không gửi một request quá lớn. Kết quả giữ đúng thứ tự đầu vào. */
const predictBatch = async (featureRows, region, lang, chunkSize = 1000) => {
    const results = [];
    for (let start = 0; start < featureRows.length; start += chunkSize) {
        const chunk = featureRows.slice(start, start + chunkSize);
        const data = await callFlask('post', '/predict-batch', { region, lang, rows: chunk });
        results.push(...data.results);
    }
    return results;
};

/** Yếu tố có cấu trúc (frontend tự diễn giải thành câu nghiệp vụ VI/EN). */
const toFactor = (r) => ({
    field: r.field,
    state: r.state,
    value: r.value,
    mean: r.mean,
    total: r.values ? r.values.Avg_class_frequency_total : undefined,
    impact: r.impact,
});

/** Dữ liệu lưu vào Mongo: giữ 3 trường cũ + thông tin thêm (thị trường, lý do, cảnh báo). */
const toPredictionDoc = (result) => ({
    probability_percent: result.probability_percent,
    risk_level: result.risk_level,
    model_used: result.model_used,
    model_type: result.model_type || MODEL_TYPE,
    region: result.region,
    model_version: result.model_version,
    reasons: (result.reasons || []).map((r) => r.text),
    warnings: (result.warnings || []).map((w) => w.message),
    factors: (result.reasons || []).map(toFactor),
    protective: (result.protective_factors || []).map(toFactor),
    flags: (result.warnings || []).map((w) => ({ field: w.field, code: w.code })),
    last_predicted_at: new Date(),
});

/* ----------------------------- ĐỌC CSV ----------------------------- */
const detectDelimiter = (headerLine) => {
    const commas = (headerLine.match(/,/g) || []).length;
    const semis = (headerLine.match(/;/g) || []).length;
    return semis > commas ? ';' : ',';
};

/** Tách 1 dòng CSV, hỗ trợ ô có ngoặc kép: "Nguyễn Văn A, Q1" */
const splitCsvLine = (line, delimiter) => {
    const cells = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
            if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
            else if (ch === '"') inQuotes = false;
            else cur += ch;
        } else if (ch === '"') inQuotes = true;
        else if (ch === delimiter) { cells.push(cur.trim()); cur = ''; }
        else cur += ch;
    }
    cells.push(cur.trim());
    return cells;
};

/**
 * Tiêu đề cột dễ đọc trong file CSV -> tên trường trong hệ thống. Nhận tiêu đề của: file mẫu trang Nhập dữ liệu,
 * file Việt Nam / Quốc tế của trang chủ, và file Xuất CSV ở trang Hội viên (để xuất ra rồi nhập lại được).
 * So khớp không phân biệt hoa/thường, dấu tiếng Việt, khoảng trắng và ký hiệu. Tên trường gốc vẫn được chấp nhận.
 */
const headerKey = (h) => String(h).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
const HEADER_ALIASES = Object.fromEntries(Object.entries({
    fullName: ['Họ tên', 'Họ và tên', 'Full name', 'Full_name', 'Name'],
    memberId: ['Mã hội viên', 'Member ID', 'Member_ID', 'ID'],
    Churn: ['Churn', 'Thực tế rời bỏ', 'Actual churn'],
    actualPhoneNumber: ['Số điện thoại', 'Điện thoại', 'Phone', 'Phone number'],
    Age: ['Tuổi', 'Age', 'Tuổi của hội viên'],
    Contract_period: ['Gói tập (tháng)', 'Gói tập', 'Plan (months)', 'Plan length', 'Thời hạn gói tập đã đăng ký (tháng)'],
    Month_to_end_contract: ['Số tháng còn lại', 'Còn lại (tháng)', 'Months left', 'Months left on contract', 'Số tháng còn lại của gói tập',
        'Còn lại của hợp đồng (tháng)', 'Time left on contract (months)'],
    Lifetime: ['Số tháng là hội viên', 'Thời gian là hội viên (tháng)', 'Member for (months)', 'Months as member',
        'Số tháng kể từ lần đăng ký đầu tiên'],
    Avg_class_frequency_total: ['Buổi/tuần trung bình', 'Số buổi/tuần trung bình', 'Average visits per week',
        'Số buổi tập trung bình mỗi tuần kể từ khi đăng ký', 'Tần suất tập trung bình (buổi/tuần)', 'Average weekly visits (visits/week)'],
    Avg_class_frequency_current_month: ['Buổi/tuần tháng này', 'Số buổi/tuần tháng này', 'Visits per week this month',
        'Số buổi tập trung bình mỗi tuần trong tháng này', 'Tần suất tập tháng này (buổi/tuần)', 'Weekly visits this month (visits/week)'],
    Group_visits: ['Lớp nhóm (0/1)', 'Tham gia lớp nhóm', 'Lớp tập nhóm', 'Group classes (0/1)', 'Group classes', 'Group visits',
        'Tham gia lớp tập nhóm (1 = có, 0 = không)', 'Tham gia lớp tập nhóm (0/1)', 'Joins group classes (0/1)'],
}).flatMap(([field, names]) => names.map((n) => [headerKey(n), field])));

/** Nhãn dễ đọc của 7 cột (dùng trong thông báo lỗi thiếu cột) */
const FEATURE_LABELS = {
    Age: 'Tuổi',
    Contract_period: 'Gói tập (tháng)',
    Month_to_end_contract: 'Số tháng còn lại',
    Lifetime: 'Số tháng là hội viên',
    Avg_class_frequency_total: 'Buổi/tuần trung bình',
    Avg_class_frequency_current_month: 'Buổi/tuần tháng này',
    Group_visits: 'Lớp nhóm (0/1)',
};

// Ký tự BOM do Excel thêm ở đầu file CSV UTF-8. Viết bằng mã số, KHÔNG dán ký tự vô hình vào code.
const BOM = String.fromCharCode(0xfeff);

/**
 * Trả về { headers, rows: [{ __line, ...cột }], missingColumns, delimiter }
 * __line = số dòng thật trong file (dòng tiêu đề là dòng 1) để báo lỗi cho người dùng.
 * missingColumns: chỉ tính trong 7 cột bắt buộc.
 */
const parseCsv = (buffer) => {
    let text = buffer.toString('utf8');
    if (text.startsWith(BOM)) text = text.slice(1);
    const lines = text.split(/\r?\n/);
    const headerIndex = lines.findIndex((l) => l.trim() !== '');
    if (headerIndex === -1) throw new AiError(400, 'File CSV trống.');

    const delimiter = detectDelimiter(lines[headerIndex]);
    const headers = splitCsvLine(lines[headerIndex], delimiter)
        .map((h) => h.replace(/^"|"$/g, '').trim())
        .map((h) => HEADER_ALIASES[headerKey(h)] || h);
    const missingColumns = FEATURES.filter((f) => !headers.includes(f));

    const rows = [];
    for (let i = headerIndex + 1; i < lines.length; i++) {
        if (lines[i].trim() === '') continue;
        const cells = splitCsvLine(lines[i], delimiter);
        const row = { __line: i + 1 };
        headers.forEach((h, idx) => { row[h] = cells[idx] !== undefined ? cells[idx] : ''; });
        rows.push(row);
    }
    if (rows.length === 0) throw new AiError(400, 'File CSV chỉ có dòng tiêu đề, chưa có dữ liệu.');
    return { headers, rows, missingColumns, delimiter };
};

const sendError = (res, err, fallbackMessage) => {
    if (err instanceof AiError) {
        return res.status(err.status).json({ error: err.message, errors: err.details });
    }
    console.error(`❌ ${fallbackMessage}:`, err.message);
    return res.status(500).json({ error: fallbackMessage });
};

module.exports = {
    FEATURES, BINARY_FEATURES, REGIONS, DEFAULT_REGION, PLANS, MODEL_TYPE, AiError,
    normalizeRegion, normalizeLang, pickFeatures, toNumberOrUndefined, parseChurn,
    callFlask, wakeFlask, predictOne, predictBatch, toPredictionDoc, parseCsv, sendError, FEATURE_LABELS,
};