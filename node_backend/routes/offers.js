/**
 * ƯU ĐÃI GIỮ CHÂN (Retention Offers) — Admin / Staff (server.js chặn người chưa đăng nhập)
 * ---------------------------------------------------------------------------------------
 * GET  /api/offers/proposals?region=vn  -> đề xuất cho đợt: hội viên Nguy cơ cao, chưa nhận ưu đãi trong 30 ngày
 * POST /api/offers/send                 -> [Admin] tạo mã cho các hội viên đã chọn, trong ngân sách của đợt
 *        body: { region, customerIds: [...], discountPercent: 5|10|15, validDays: 7|14|30, budget }
 * POST /api/offers/single               -> tạo mã cho 1 hội viên (Nguy cơ cao / Cần lưu ý), trong hạn mức tháng
 *        body: { customerId, discountPercent, validDays }
 * GET  /api/offers/allowance?region=vn  -> hạn mức tháng cho nhân viên: tổng, đã dùng, còn lại
 * GET  /api/offers/log?region=vn        -> nhật ký mã đã cấp (mới nhất trước)
 *
 * Phòng tập tự gửi mã cho hội viên: nhân viên sao chép nội dung (Zalo/SMS) hoặc áp dụng tại quầy.
 * Mức giảm 5/10/15% trên giá gia hạn đúng gói hiện tại; không cấp lại cho cùng 1 người trong 30 ngày.
 */
const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const Customer = require('../models/Customer');
const Offer = require('../models/Offer');
const Setting = require('../models/Setting');
const { requireAdmin } = require('../middleware/auth');
const { AiError, DEFAULT_REGION, normalizeRegion, sendError } = require('../utils/ai');

// Giá gói THAM KHẢO phân khúc tầm trung (dùng để ước tính chi phí ưu đãi; ghi rõ trong báo cáo)
// VN: đồng (tham khảo CITIGYM, UP GYM, Fit24) | Quốc tế: USD (tham khảo Anytime Fitness, Gold's Gym)
const PLAN_PRICES = {
    vn: { 1: 500000, 3: 1350000, 6: 2500000, 12: 4500000 },
    global: { 1: 50, 6: 270, 12: 480 },
};
const CURRENCY = { vn: 'VND', global: 'USD' };
const DISCOUNT_OPTIONS = [5, 10, 15];
const DEFAULT_DISCOUNT = 10;
const VALID_DAYS_OPTIONS = [7, 14, 30];
const DEFAULT_VALID_DAYS = 14;
const COOLDOWN_DAYS = 30;           // không gửi lại cùng 1 người trong 30 ngày
const MAX_PER_BATCH = 500;
const ACTIVE = 'Đang hoạt động';

const regionFilter = (region) => (region === DEFAULT_REGION
    ? { $or: [{ region }, { region: { $exists: false } }] }
    : { region });

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

/** Làm tròn chi phí: VND tới 1.000đ, USD tới 1 đô */
const roundMoney = (value, region) => (region === 'vn' ? Math.round(value / 1000) * 1000 : Math.round(value));

const fmtMoney = (value, region) => (region === 'vn'
    ? `${Math.round(value).toLocaleString('de-DE')}đ`
    : `$${Math.round(value).toLocaleString('en-US')}`);

const fmtDate = (d, region) => d.toLocaleDateString(region === 'vn' ? 'vi-VN' : 'en-GB',
    { day: '2-digit', month: region === 'vn' ? '2-digit' : 'short', year: 'numeric' });

/** Mã ưu đãi dạng GYM-XXXXXX (bỏ các ký tự dễ nhầm 0/O, 1/I) */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => {
    const bytes = crypto.randomBytes(6);
    let s = '';
    for (let i = 0; i < 6; i += 1) s += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    return `GYM-${s}`;
};

/** Nội dung để nhân viên sao chép gửi hội viên (Zalo/SMS): VN tiếng Việt, Quốc tế tiếng Anh */
const offerMessage = ({ region, name, plan, price, finalPrice, discount, code, expiresAt }) => (region === 'vn'
    ? `Chào ${name}, phòng tập gửi bạn ưu đãi gia hạn: giảm ${discount}% gói ${plan} tháng `
      + `(còn ${fmtMoney(finalPrice, region)} thay vì ${fmtMoney(price, region)}). `
      + `Mã ${code}, dùng đến hết ngày ${fmtDate(expiresAt, region)}. Vui lòng đưa mã cho quầy lễ tân khi gia hạn.`
    : `Hi ${name}, here is your renewal offer: ${discount}% off your ${plan}-month plan `
      + `(${fmtMoney(finalPrice, region)} instead of ${fmtMoney(price, region)}). `
      + `Code ${code}, valid until ${fmtDate(expiresAt, region)}. Show this code at reception when you renew.`);

/** Tên gọi ngắn: tên Việt lấy chữ cuối, tên quốc tế lấy chữ đầu */
const shortName = (fullName, region) => {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return region === 'vn' ? 'bạn' : 'there';
    return region === 'vn' ? parts[parts.length - 1] : parts[0];
};

/** Tạo 1 mã ưu đãi (thử lại khi trùng mã) và ghi nhật ký */
const createOffer = async ({ c, region, price, amount, finalPrice, discount, validDays, expiresAt, batchId, sentBy, kind }) => {
    let code = makeCode();
    for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
            return await Offer.create({
                customer: c._id, region, fullName: c.fullName,
                risk_level: c.prediction?.risk_level, probability_percent: c.prediction?.probability_percent,
                Contract_period: c.Contract_period, currency: CURRENCY[region],
                plan_price: price, discount_percent: discount, discount_amount: amount, final_price: finalPrice,
                code, valid_days: validDays, expires_at: expiresAt, kind,
                channel: 'manual', status: 'sent', batch_id: batchId, sent_by: sentBy,
                message: offerMessage({ region, name: shortName(c.fullName, region), plan: c.Contract_period, price, finalPrice, discount, code, expiresAt }),
            });
        } catch (e) {
            if (e?.code === 11000) { code = makeCode(); continue; }   // trùng mã (rất hiếm) -> tạo mã khác
            throw e;
        }
    }
    throw new Error('Không tạo được mã ưu đãi.');
};

const startOfMonth = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); };

/** Hạn mức tháng cho mã tạo lẻ (kind 'single') */
const allowanceOf = async (region) => {
    const [setting, used] = await Promise.all([
        Setting.findOne({ region }).lean(),
        Offer.aggregate([
            { $match: { region, kind: 'single', status: 'sent', createdAt: { $gte: startOfMonth() } } },
            { $group: { _id: null, cost: { $sum: '$discount_amount' }, count: { $sum: 1 } } },
        ]),
    ]);
    const budget = setting?.staffMonthlyBudget || 0;
    const spent = used[0]?.cost || 0;
    return {
        region, currency: CURRENCY[region], budget, spent, count: used[0]?.count || 0, remaining: Math.max(budget - spent, 0),
        prices: PLAN_PRICES[region], discountOptions: DISCOUNT_OPTIONS, defaultDiscount: DEFAULT_DISCOUNT,
        validDaysOptions: VALID_DAYS_OPTIONS, defaultValidDays: DEFAULT_VALID_DAYS, cooldownDays: COOLDOWN_DAYS,
    };
};

/** Id những hội viên đã nhận ưu đãi trong COOLDOWN_DAYS ngày gần đây (cùng thị trường) */
const recentlyOfferedIds = async (region) => {
    const recent = await Offer.find({ region, status: 'sent', createdAt: { $gte: daysAgo(COOLDOWN_DAYS) } })
        .select('customer').lean();
    return new Set(recent.map((o) => String(o.customer)));
};

// --- 1. DANH SÁCH ĐỀ XUẤT (chưa gửi gì) ---
router.get('/proposals', async (req, res) => {
    try {
        const region = normalizeRegion(req.query.region);
        const [highs, recentIds] = await Promise.all([
            Customer.find({ ...regionFilter(region), status: ACTIVE, 'prediction.risk_level': 'Cao' })
                .select('fullName actualPhoneNumber Contract_period Month_to_end_contract prediction')
                .lean(),
            recentlyOfferedIds(region),
        ]);

        const items = [];
        let recentlyOffered = 0;
        highs.forEach((c) => {
            if (recentIds.has(String(c._id))) { recentlyOffered += 1; return; }
            items.push({
                _id: c._id,
                fullName: c.fullName,
                actualPhoneNumber: c.actualPhoneNumber,
                Contract_period: c.Contract_period,
                Month_to_end_contract: c.Month_to_end_contract,
                probability_percent: c.prediction?.probability_percent,
                mainReason: (c.prediction?.reasons || [])[0] || '',
                topFactor: (c.prediction?.factors || [])[0] || null,
                plan_price: PLAN_PRICES[region][c.Contract_period] ?? null,   // null = gói không có trong bảng giá
            });
        });
        items.sort((a, b) => (b.probability_percent ?? 0) - (a.probability_percent ?? 0));

        res.status(200).json({
            region,
            currency: CURRENCY[region],
            prices: PLAN_PRICES[region],
            discountOptions: DISCOUNT_OPTIONS,
            defaultDiscount: DEFAULT_DISCOUNT,
            validDaysOptions: VALID_DAYS_OPTIONS,
            defaultValidDays: DEFAULT_VALID_DAYS,
            cooldownDays: COOLDOWN_DAYS,
            recentlyOffered,          // số người mức Cao bị bỏ qua vì đã nhận ưu đãi trong 30 ngày
            items,
        });
    } catch (error) {
        sendError(res, error, 'Lỗi khi lấy danh sách đề xuất ưu đãi.');
    }
});

// --- 2. GỬI ƯU ĐÃI (chỉ những người đã được duyệt) ---
router.post('/send', requireAdmin, async (req, res) => {
    try {
        const body = req.body || {};
        const region = normalizeRegion(body.region);
        const discount = Number(body.discountPercent ?? DEFAULT_DISCOUNT);
        const validDays = Number(body.validDays ?? DEFAULT_VALID_DAYS);
        const budget = Number(body.budget);
        const ids = Array.isArray(body.customerIds) ? [...new Set(body.customerIds.map(String))] : [];

        if (!DISCOUNT_OPTIONS.includes(discount)) throw new AiError(400, `Mức giảm chỉ được chọn ${DISCOUNT_OPTIONS.join(' / ')}%.`);
        if (!VALID_DAYS_OPTIONS.includes(validDays)) throw new AiError(400, `Hạn dùng chỉ được chọn ${VALID_DAYS_OPTIONS.join(' / ')} ngày.`);
        if (!Number.isFinite(budget) || budget <= 0) throw new AiError(400, 'Vui lòng nhập ngân sách đợt này (lớn hơn 0).');
        if (!ids.length) throw new AiError(400, 'Chưa chọn hội viên nào.');
        if (ids.length > MAX_PER_BATCH) throw new AiError(400, `Tối đa ${MAX_PER_BATCH} hội viên mỗi đợt.`);

        // Kiểm tra lại điều kiện ở server (không tin dữ liệu từ trình duyệt)
        const [members, recentIds] = await Promise.all([
            Customer.find({ _id: { $in: ids } }).select('fullName region status Contract_period prediction').lean(),
            recentlyOfferedIds(region),
        ]);
        const skipped = [];
        const eligible = [];
        members.forEach((c) => {
            const reason = ((c.region || DEFAULT_REGION) !== region && 'khác thị trường')
                || (c.status !== ACTIVE && 'chưa hoạt động')
                || (c.prediction?.risk_level !== 'Cao' && 'không còn ở mức Nguy cơ cao')
                || (recentIds.has(String(c._id)) && `đã nhận ưu đãi trong ${COOLDOWN_DAYS} ngày`)
                || (!PLAN_PRICES[region][c.Contract_period] && `gói ${c.Contract_period} tháng không có trong bảng giá`);
            if (reason) skipped.push({ fullName: c.fullName, reason });
            else eligible.push(c);
        });
        if (members.length < ids.length) skipped.push({ fullName: '(không tìm thấy)', reason: `${ids.length - members.length} hội viên đã bị xóa` });
        if (!eligible.length) throw new AiError(400, 'Không có hội viên nào đủ điều kiện nhận ưu đãi.', skipped);

        // Chi phí = mức giảm × giá gói hiện tại; vượt ngân sách -> không gửi ai
        const plans = eligible.map((c) => {
            const price = PLAN_PRICES[region][c.Contract_period];
            const amount = roundMoney(price * discount / 100, region);
            return { c, price, amount, finalPrice: price - amount };
        });
        const totalCost = plans.reduce((s, p) => s + p.amount, 0);
        if (totalCost > budget) {
            throw new AiError(400, `Tổng chi phí ưu đãi ${fmtMoney(totalCost, region)} vượt ngân sách ${fmtMoney(budget, region)}. Hãy bỏ bớt hội viên hoặc giảm mức ưu đãi.`);
        }

        const batchId = `${region}-${Date.now()}`;
        const expiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);
        const sentBy = req.user?.fullName || 'Admin';
        const sent = [];
        const failed = [];

        for (const { c, price, amount, finalPrice } of plans) {
            try {
                const offer = await createOffer({ c, region, price, amount, finalPrice, discount, validDays, expiresAt, batchId, sentBy, kind: 'batch' });
                sent.push({ customer: c._id, fullName: c.fullName, code: offer.code, discount_amount: amount, message: offer.message });
            } catch (e) {
                failed.push({ fullName: c.fullName, reason: e.message });
            }
        }

        const sentCost = sent.reduce((s, x) => s + x.discount_amount, 0);
        const message = `Đã tạo ${sent.length} mã ưu đãi giảm ${discount}% (chi phí ${fmtMoney(sentCost, region)} / ngân sách ${fmtMoney(budget, region)}).`
            + (skipped.length ? ` Bỏ qua ${skipped.length} hội viên không đủ điều kiện.` : '')
            + (failed.length ? ` ${failed.length} mã tạo lỗi.` : '');
        res.status(200).json({ message, batchId, sent, skipped, failed, totalCost: sentCost, expiresAt });
    } catch (error) {
        sendError(res, error, 'Lỗi khi tạo ưu đãi.');
    }
});

// --- 2b. TẠO MÃ CHO 1 HỘI VIÊN: nhân viên trong hạn mức tháng; Admin không giới hạn ---
router.post('/single', async (req, res) => {
    try {
        const body = req.body || {};
        const discount = Number(body.discountPercent ?? DEFAULT_DISCOUNT);
        const validDays = Number(body.validDays ?? DEFAULT_VALID_DAYS);
        if (!DISCOUNT_OPTIONS.includes(discount)) throw new AiError(400, `Mức giảm chỉ được chọn ${DISCOUNT_OPTIONS.join(' / ')}%.`);
        if (!VALID_DAYS_OPTIONS.includes(validDays)) throw new AiError(400, `Hạn dùng chỉ được chọn ${VALID_DAYS_OPTIONS.join(' / ')} ngày.`);
        if (!/^[0-9a-f]{24}$/i.test(String(body.customerId || ''))) throw new AiError(404, 'Không tìm thấy hội viên.');

        const c = await Customer.findById(body.customerId).select('fullName region status Contract_period prediction').lean();
        if (!c) throw new AiError(404, 'Không tìm thấy hội viên.');
        const region = c.region || DEFAULT_REGION;
        if (c.status !== ACTIVE) throw new AiError(400, 'Hội viên này không còn hoạt động.');
        if (!['Cao', 'Trung bình'].includes(c.prediction?.risk_level)) {
            throw new AiError(400, 'Chỉ tạo ưu đãi giữ chân cho hội viên Nguy cơ cao hoặc Cần lưu ý.');
        }
        const recentIds = await recentlyOfferedIds(region);
        if (recentIds.has(String(c._id))) throw new AiError(400, `Hội viên này đã nhận ưu đãi trong ${COOLDOWN_DAYS} ngày gần đây.`);
        const price = PLAN_PRICES[region][c.Contract_period];
        if (!price) throw new AiError(400, `Gói ${c.Contract_period} tháng không có trong bảng giá.`);

        const amount = roundMoney(price * discount / 100, region);
        // Quản lý tự duyệt mã của mình: không bị giới hạn bởi hạn mức tháng của nhân viên
        const isManager = req.user?.role === 'Admin';
        const allowance = isManager ? null : await allowanceOf(region);
        if (allowance && amount > allowance.remaining) {
            throw new AiError(400, `Hạn mức ưu đãi tháng này còn ${fmtMoney(allowance.remaining, region)}, không đủ cho mã ${fmtMoney(amount, region)}. `
                + 'Hãy chọn mức giảm thấp hơn hoặc nhờ quản lý tăng hạn mức.');
        }

        const expiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);
        const offer = await createOffer({
            c, region, price, amount, finalPrice: price - amount, discount, validDays, expiresAt,
            batchId: `single-${Date.now()}`, sentBy: req.user?.fullName || 'Nhân viên', kind: isManager ? 'manager' : 'single',
        });
        res.status(201).json({ message: `Đã tạo mã ${offer.code} cho ${c.fullName}.`, offer });
    } catch (error) {
        sendError(res, error, 'Lỗi khi tạo ưu đãi.');
    }
});

// --- 2c. HẠN MỨC THÁNG CHO MÃ TẠO LẺ ---
router.get('/allowance', async (req, res) => {
    try {
        res.status(200).json(await allowanceOf(normalizeRegion(req.query.region)));
    } catch (error) {
        sendError(res, error, 'Lỗi khi lấy hạn mức ưu đãi.');
    }
});

// --- 3. NHẬT KÝ MÃ ĐÃ CẤP (mới nhất trước) ---
router.get('/log', async (req, res) => {
    try {
        const region = normalizeRegion(req.query.region);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
        const items = await Offer.find({ region }).sort({ createdAt: -1 }).limit(limit).lean();
        res.status(200).json({ region, items });
    } catch (error) {
        sendError(res, error, 'Lỗi khi lấy nhật ký ưu đãi.');
    }
});

module.exports = router;