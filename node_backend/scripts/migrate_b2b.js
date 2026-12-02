/**
 * CHUYỂN DỮ LIỆU SANG BẢN B2B (bỏ cổng hội viên)
 * ---------------------------------------------
 * Chạy trong thư mục node_backend:
 *   node scripts/migrate_b2b.js          -> CHỈ XEM TRƯỚC, không sửa gì
 *   node scripts/migrate_b2b.js --apply  -> sửa thật
 *
 * Việc làm:
 *  1. Xóa các trường tài khoản hội viên: username, password, expectedStartDate, admin_message.
 *  2. Hội viên "Chờ duyệt" (tự đăng ký qua cổng cũ) -> "Đang hoạt động".
 *  3. Hội viên chưa có trạng thái chăm sóc -> outreach.status = 'none'.
 * Sau khi chạy: đăng nhập Admin, vào Tổng quan, bấm "Cập nhật đánh giá" cho từng thị trường
 * để mọi hội viên có lý do nguy cơ dạng mới (hiển thị song ngữ).
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const Customer = require('../models/Customer');

const APPLY = process.argv.includes('--apply');

async function main() {
    await mongoose.connect(process.env.MONGODB_URI);
    const col = Customer.collection;

    const withAccount = { $or: [
        { username: { $exists: true } }, { password: { $exists: true } },
        { expectedStartDate: { $exists: true } }, { admin_message: { $exists: true } },
    ] };
    const pending = { status: 'Chờ duyệt' };
    const noOutreach = { 'outreach.status': { $exists: false } };

    const [a, b, c] = await Promise.all([
        col.countDocuments(withAccount), col.countDocuments(pending), col.countDocuments(noOutreach),
    ]);
    console.log(`Hồ sơ còn trường tài khoản hội viên: ${a}`);
    console.log(`Hồ sơ "Chờ duyệt":                   ${b}`);
    console.log(`Hồ sơ chưa có trạng thái chăm sóc:   ${c}`);

    if (!APPLY) {
        console.log('\nChế độ xem trước. Thêm --apply để sửa thật.');
    } else {
        await col.updateMany(withAccount, { $unset: { username: '', password: '', expectedStartDate: '', admin_message: '' } });
        await col.updateMany(pending, { $set: { status: 'Đang hoạt động' } });
        await col.updateMany(noOutreach, { $set: { outreach: { status: 'none' } } });
        try { await col.dropIndex('username_1'); } catch { /* chỉ mục không tồn tại */ }
        console.log('\nĐã chuyển dữ liệu xong.');
    }
    await mongoose.disconnect();
}

main().catch((err) => { console.error('Lỗi:', err.message); process.exit(1); });
