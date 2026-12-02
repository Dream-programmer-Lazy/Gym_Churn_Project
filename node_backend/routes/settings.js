/**
 * CÀI ĐẶT THEO THỊ TRƯỜNG
 * GET /api/settings?region=vn  -> Admin / Staff xem
 * PUT /api/settings            -> chỉ Admin. body: { region, staffMonthlyBudget }
 */
const express = require('express');
const router = express.Router();
const Setting = require('../models/Setting');
const { requireAdmin } = require('../middleware/auth');
const { AiError, normalizeRegion, sendError } = require('../utils/ai');

const CURRENCY = { vn: 'VND', global: 'USD' };

const view = (region, doc) => ({
    region,
    currency: CURRENCY[region],
    staffMonthlyBudget: doc?.staffMonthlyBudget || 0,
    updatedBy: doc?.updatedBy,
    updatedAt: doc?.updatedAt,
});

router.get('/', async (req, res) => {
    try {
        const region = normalizeRegion(req.query.region);
        res.status(200).json(view(region, await Setting.findOne({ region }).lean()));
    } catch (error) {
        sendError(res, error, 'Lỗi khi lấy cài đặt.');
    }
});

router.put('/', requireAdmin, async (req, res) => {
    try {
        const body = req.body || {};
        const region = normalizeRegion(body.region);
        const budget = Number(body.staffMonthlyBudget);
        if (!Number.isFinite(budget) || budget < 0) throw new AiError(400, 'Hạn mức phải là số không âm.');
        const doc = await Setting.findOneAndUpdate(
            { region },
            { $set: { staffMonthlyBudget: Math.round(budget), updatedBy: req.user?.fullName } },
            { new: true, upsert: true },
        ).lean();
        res.status(200).json({ message: 'Đã lưu cài đặt.', setting: view(region, doc) });
    } catch (error) {
        sendError(res, error, 'Lỗi khi lưu cài đặt.');
    }
});

module.exports = router;
