/**
 * GIỚI HẠN ĐĂNG NHẬP SAI (chống dò mật khẩu)
 * ------------------------------------------
 * - Mỗi cặp (địa chỉ IP + tên đăng nhập): tối đa 10 lần sai trong 15 phút.
 * - Mỗi địa chỉ IP (dò nhiều tên khác nhau): tối đa 50 lần sai trong 15 phút.
 * Quá mức -> 429 kèm số phút phải chờ. Đăng nhập đúng -> xóa bộ đếm của cặp đó và trả lại 1 lượt cho IP.
 * Lượt thử được đếm NGAY TRƯỚC khi so mật khẩu (recordAttempt), không đợi so xong:
 * nếu đợi, kẻ dò gửi 100 request cùng lúc sẽ lọt hết qua bước kiểm tra trước khi kịp bị đếm.
 * Vì lần đúng được trả lại, thực tế chỉ lần SAI bị tính: nhân viên đăng nhập đúng nhiều lần không bị chặn.
 *
 * Bộ đếm nằm trong bộ nhớ của tiến trình. Trên Vercel mỗi phiên bản hàm có bộ đếm riêng,
 * nên đây là lớp bảo vệ "cố gắng tốt nhất": đủ chặn dò mật khẩu liên tục từ một máy,
 * không thay được giới hạn dùng kho chung (Redis...) nếu sau này cần chặt hơn.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_USER = 10;
const MAX_PER_IP = 50;
const MAX_KEYS = 10000;   // chặn bộ nhớ phình to khi bị dò bằng rất nhiều tên

const attempts = new Map();   // key -> { count, resetAt }

const now = () => Date.now();

const prune = () => {
    const t = now();
    for (const [key, v] of attempts) if (v.resetAt <= t) attempts.delete(key);
    // Vẫn quá nhiều (đang bị dò dồn dập): bỏ các khóa cũ nhất (Map giữ thứ tự thêm vào)
    while (attempts.size > MAX_KEYS) attempts.delete(attempts.keys().next().value);
};

const keysOf = (ip, username) => ({
    user: `u:${ip}:${String(username || '').trim().toLowerCase()}`,
    ip: `ip:${ip}`,
});

const live = (key) => {
    const v = attempts.get(key);
    if (!v) return null;
    if (v.resetAt <= now()) { attempts.delete(key); return null; }
    return v;
};

/** Số giây còn bị chặn; 0 = được thử */
const blockedFor = (ip, username) => {
    const k = keysOf(ip, username);
    const u = live(k.user);
    const i = live(k.ip);
    const waits = [];
    if (u && u.count >= MAX_PER_USER) waits.push(u.resetAt - now());
    if (i && i.count >= MAX_PER_IP) waits.push(i.resetAt - now());
    return waits.length ? Math.ceil(Math.max(...waits) / 1000) : 0;
};

const bump = (key) => {
    const v = live(key);
    if (v) v.count += 1;
    else attempts.set(key, { count: 1, resetAt: now() + WINDOW_MS });
};

/** Gọi ngay trước khi so mật khẩu */
const recordAttempt = (ip, username) => {
    if (attempts.size > MAX_KEYS) prune();
    const k = keysOf(ip, username);
    bump(k.user);
    bump(k.ip);
};

/** Đăng nhập đúng: xóa bộ đếm của cặp IP + tên, trả lại lượt đã tính cho IP */
const recordSuccess = (ip, username) => {
    const k = keysOf(ip, username);
    attempts.delete(k.user);
    const i = live(k.ip);
    if (i) i.count = Math.max(0, i.count - 1);
};

/** Chỉ dùng trong test */
const resetAll = () => attempts.clear();

module.exports = { blockedFor, recordAttempt, recordSuccess, resetAll, MAX_PER_USER, MAX_PER_IP, WINDOW_MS };
