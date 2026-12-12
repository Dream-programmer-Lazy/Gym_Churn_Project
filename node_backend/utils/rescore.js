/**
 * CHẤM LẠI HỘI VIÊN KHI CÓ PHIÊN BẢN ĐÁNH GIÁ MỚI
 * -----------------------------------------------
 * Mô hình KHÔNG được huấn luyện lại trong app. Nhóm dữ liệu chạy flask_ai/train_model.py riêng rồi thay file .pkl.
 * Mỗi lần chấm, hội viên được ghi kèm phiên bản (prediction.model_version = thời điểm huấn luyện của mô hình).
 * Khi Flask nạp mô hình có phiên bản khác, Node tự chấm lại những hội viên đang hoạt động còn mang phiên bản cũ,
 * một lần cho mỗi phiên bản. Không còn nút "Cập nhật đánh giá" trên giao diện.
 *
 * MẶC ĐỊNH TẮT: việc này ghi vào cơ sở dữ liệu thật, nên chỉ chạy khi đặt AUTO_RESCORE=on.
 * Chạy nền: màn hình không phải chờ chấm lại xong mới hiện danh sách.
 */
const Customer = require('../models/Customer');
const { FEATURES, REGIONS, DEFAULT_REGION, pickFeatures, callFlask, predictBatch, toPredictionDoc } = require('./ai');

const ACTIVE = 'Đang hoạt động';
const ADMIN_LANG = 'vi';          // lý do lưu vào Mongo luôn bằng tiếng Việt
const HISTORY_LIMIT = 50;         // giữ tối đa 50 lần đánh giá gần nhất cho mỗi hội viên
const CHUNK = 1000;
const CHECK_EVERY_MS = 10 * 60 * 1000;
const ENABLED = String(process.env.AUTO_RESCORE || '').toLowerCase() === 'on';

const historyPush = (prediction) => ({ predictionHistory: { $each: [prediction], $slice: -HISTORY_LIMIT } });

/** Điều kiện lọc theo thị trường. Hồ sơ cũ (tạo trước khi có trường region) được coi là 'vn'. */
const regionFilter = (region) => (region === DEFAULT_REGION
    ? { $or: [{ region }, { region: { $exists: false } }] }
    : { region });

/**
 * Chấm lại hội viên đang hoạt động của một thị trường.
 * onlyVersion: chỉ chấm những người chưa được chấm bằng phiên bản này (dùng cho tự động).
 */
const rescoreRegion = async (region, { onlyVersion } = {}) => {
    const filter = { ...regionFilter(region), status: ACTIVE };
    if (onlyVersion) filter['prediction.model_version'] = { $ne: onlyVersion };
    const members = await Customer.find(filter).select(['_id', 'fullName', 'prediction', ...FEATURES].join(' ')).lean();
    const counts = { 'Cao': 0, 'Trung bình': 0, 'Thấp': 0 };
    if (!members.length) return { total: 0, scored: 0, failed: 0, counts, newlyHigh: 0, rowErrors: [] };

    const results = await predictBatch(members.map(pickFeatures), region, ADMIN_LANG);
    const rowErrors = [];
    const ops = [];
    let newlyHigh = 0;
    results.forEach((r, idx) => {
        const c = members[idx];
        if (!r.ok) {
            rowErrors.push({ fullName: c.fullName, message: r.errors.map((e) => e.message).join(' ') });
            return;
        }
        const prediction = toPredictionDoc(r);
        counts[prediction.risk_level] += 1;
        const before = c.prediction?.risk_level;
        if (prediction.risk_level === 'Cao' && (before === 'Thấp' || before === 'Trung bình')) newlyHigh += 1;
        // Lọc thêm theo phiên bản: hai tiến trình chạy cùng lúc không ghi lịch sử hai lần
        const docFilter = onlyVersion ? { _id: c._id, 'prediction.model_version': { $ne: onlyVersion } } : { _id: c._id };
        ops.push({ updateOne: { filter: docFilter, update: { $set: { prediction }, $push: historyPush(prediction) } } });
    });
    for (let i = 0; i < ops.length; i += CHUNK) {
        await Customer.bulkWrite(ops.slice(i, i + CHUNK), { ordered: false });
    }
    return { total: members.length, scored: ops.length, failed: rowErrors.length, counts, newlyHigh, rowErrors };
};

/* ---------- Tự động: kiểm tra phiên bản tối đa 10 phút một lần ---------- */
let lastCheckAt = 0;
let running = null;
const doneVersion = {};           // thị trường -> phiên bản đã chấm xong trong tiến trình này

const checkAndRescore = async () => {
    const health = await callFlask('get', '/health');
    for (const region of REGIONS) {
        const version = health?.models?.[region]?.trained_at_utc;
        if (!version || doneVersion[region] === version) continue;
        const r = await rescoreRegion(region, { onlyVersion: version });
        doneVersion[region] = version;
        if (r.total) {
            console.log(`🔄 Phiên bản đánh giá mới (${region}, ${version.slice(0, 10)}): đã chấm lại ${r.scored}/${r.total} hội viên`
                + (r.failed ? `, ${r.failed} hội viên thiếu số liệu.` : '.'));
        }
    }
};

/** Gọi ở đầu các màn danh sách, KHÔNG await (chạy nền). Không ném lỗi: lỗi chỉ ghi log. */
const maybeAutoRescore = async () => {
    if (!ENABLED) return;
    if (running) return running;
    if (Date.now() - lastCheckAt < CHECK_EVERY_MS) return;
    lastCheckAt = Date.now();
    running = checkAndRescore()
        .catch((err) => console.warn('⚠️ Không tự chấm lại được theo phiên bản mới:', err.message))
        .finally(() => { running = null; });
    return running;
};

module.exports = { ACTIVE, ADMIN_LANG, HISTORY_LIMIT, historyPush, regionFilter, rescoreRegion, maybeAutoRescore };
