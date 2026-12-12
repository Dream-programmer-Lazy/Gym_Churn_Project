/**
 * CÀI ĐẶT (chỉ Admin)
 * GET /api/settings/model-versions -> ngày huấn luyện của phiên bản đánh giá đang dùng, theo thị trường
 *   { vn: '2026-12-09T12:14:25...', global: '...' } (null nếu máy chủ AI chưa nạp mô hình đó)
 *
 * Hạn mức ưu đãi cho nhân viên đã bỏ cùng chức năng tạo mã ưu đãi (góp ý buổi demo 1, B1-07 cách 1).
 * Collection settings cũ trong MongoDB được giữ nguyên, không đọc nữa.
 */
const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');
const { REGIONS, callFlask, sendError } = require('../utils/ai');

router.get('/model-versions', requireAdmin, async (req, res) => {
    try {
        const health = await callFlask('get', '/health');
        res.status(200).json(Object.fromEntries(REGIONS.map((r) => [r, health?.models?.[r]?.trained_at_utc || null])));
    } catch (error) {
        sendError(res, error, 'Không lấy được phiên bản đánh giá.');
    }
});

module.exports = router;
