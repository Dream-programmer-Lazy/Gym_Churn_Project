/**
 * GIỚI HẠN TẦN SUẤT CHO API CÔNG KHAI (/api/predict — chấm điểm dùng thử, không cần đăng nhập)
 * ---------------------------------------------------------------------------------------------
 * - Mỗi địa chỉ IP: tối đa MAX_PER_IP request trong WINDOW_MS. Quá mức -> 429 kèm số phút phải chờ.
 * - Mục đích: không để một máy gửi dồn dập làm quá tải Flask. API này không đọc / ghi MongoDB.
 *
 * Bộ đếm nằm trong bộ nhớ của tiến trình (giống loginLimit.js): trên Vercel mỗi phiên bản hàm
 * có bộ đếm riêng, nên đây là lớp bảo vệ "cố gắng tốt nhất".
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_IP = 60;
const MAX_KEYS = 10000;   // chặn bộ nhớ phình to khi có rất nhiều IP khác nhau

const hits = new Map();   // ip -> { count, resetAt }

const prune = (t) => {
    for (const [key, v] of hits) if (v.resetAt <= t) hits.delete(key);
    while (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value);
};

const publicLimit = (req, res, next) => {
    const t = Date.now();
    if (hits.size > MAX_KEYS) prune(t);
    const ip = req.ip || 'unknown';
    let v = hits.get(ip);
    if (!v || v.resetAt <= t) {
        v = { count: 0, resetAt: t + WINDOW_MS };
        hits.set(ip, v);
    }
    v.count += 1;
    if (v.count > MAX_PER_IP) {
        const minutes = Math.max(1, Math.ceil((v.resetAt - t) / 60000));
        const en = String(req.query.lang || req.body?.lang || '').toLowerCase() === 'en';
        res.set('Retry-After', String(Math.ceil((v.resetAt - t) / 1000)));
        return res.status(429).json({
            error: en
                ? `Too many requests. Please try again in ${minutes} minute(s).`
                : `Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau ${minutes} phút.`,
        });
    }
    return next();
};

/** Chỉ dùng trong test */
const resetAll = () => hits.clear();

module.exports = { publicLimit, resetAll, MAX_PER_IP, WINDOW_MS };
