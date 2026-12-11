/**
 * BỔ SUNG CỘT Group_visits CHO HỘI VIÊN ĐÃ CÓ (sau khi đổi mô hình sang 7 cột mới, 12/2026)
 * -----------------------------------------------------------------------------------------
 * Mô hình mới dùng Group_visits (0 = không tham gia lớp tập nhóm, 1 = có) thay cho chi tiêu thêm.
 * Hồ sơ nào chưa có Group_visits sẽ bị báo "Thiếu 'Tham gia lớp tập nhóm'" khi bấm Cập nhật đánh giá.
 *
 * Chạy trong thư mục node_backend:
 *   node scripts/them_group_visits.js                       -> CHỈ XEM TRƯỚC: đếm hồ sơ thiếu cột, không sửa gì
 *   node scripts/them_group_visits.js --apply --gia-tri=0   -> điền 0 cho mọi hồ sơ còn thiếu
 *   node scripts/them_group_visits.js --apply --gia-tri=1   -> điền 1 cho mọi hồ sơ còn thiếu
 *
 * Tốt nhất là nhập lại file CSV có cột Group_visits (trang Nhập dữ liệu, chọn "Cập nhật hồ sơ cũ"):
 * mỗi hội viên có đúng giá trị thật. Chỉ dùng --apply khi không có số liệu thật.
 * Sau khi chạy: đăng nhập Admin, vào Tổng quan, bấm "Cập nhật đánh giá" cho từng thị trường.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const Customer = require('../models/Customer');

const APPLY = process.argv.includes('--apply');
const valueArg = process.argv.find((a) => a.startsWith('--gia-tri='));
const VALUE = valueArg ? Number(valueArg.split('=')[1]) : undefined;

async function main() {
    if (APPLY && VALUE !== 0 && VALUE !== 1) {
        console.error('Dùng --apply phải kèm --gia-tri=0 hoặc --gia-tri=1.');
        process.exit(1);
    }
    await mongoose.connect(process.env.MONGODB_URI);
    const col = Customer.collection;
    const missing = { Group_visits: { $exists: false } };

    const [total, vn, global] = await Promise.all([
        col.countDocuments(missing),
        col.countDocuments({ ...missing, region: 'vn' }),
        col.countDocuments({ ...missing, region: 'global' }),
    ]);
    console.log(`Hồ sơ chưa có Group_visits: ${total} (Việt Nam: ${vn}, Quốc tế: ${global})`);

    if (!APPLY) {
        console.log('\nChế độ xem trước, chưa sửa gì. Thêm --apply --gia-tri=0 (hoặc 1) để điền thật.');
    } else if (total > 0) {
        const r = await col.updateMany(missing, { $set: { Group_visits: VALUE } });
        console.log(`\nĐã điền Group_visits = ${VALUE} cho ${r.modifiedCount} hồ sơ.`);
        console.log('Tiếp theo: vào Tổng quan, bấm "Cập nhật đánh giá" cho từng thị trường.');
    }
    await mongoose.disconnect();
}

main().catch((err) => { console.error('Lỗi:', err.message); process.exit(1); });
