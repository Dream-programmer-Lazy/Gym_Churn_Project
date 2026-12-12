/**
 * QUẢN LÝ HỘI VIÊN (Admin / Staff — server.js đã chặn người chưa đăng nhập)
 * ------------------------------------------------------------------------
 * GET    /api/customers?region=vn          -> danh sách 1 thị trường (trường cần cho bảng)
 * GET    /api/customers/summary            -> Tổng quan: đếm theo thị trường, mức nguy cơ, trạng thái chăm sóc
 * GET    /api/customers/care?region=vn     -> Danh sách ưu tiên chăm sóc (Nguy cơ cao + Cần lưu ý)
 * GET    /api/customers/:id                -> chi tiết: lịch sử đánh giá, nhật ký chăm sóc, ưu đãi đã cấp
 * POST   /api/customers                    -> thêm hội viên + đánh giá
 * PUT    /api/customers/:id                -> sửa chỉ số + đánh giá lại (thêm 1 dòng lịch sử)
 * POST   /api/customers/:id/rescore        -> chấm lại 1 hội viên (không còn nút trên giao diện, giữ cho API)
 * PATCH  /api/customers/:id/outreach       -> cập nhật trạng thái chăm sóc + ghi chú
 * --- Chỉ Admin ---
 * DELETE /api/customers/:id
 * POST   /api/customers/upload-csv         -> nhập CSV + đánh giá + lưu (form-data: file, region, onDuplicate?)
 * POST   /api/customers/bulk               -> lưu nhiều dòng (JSON: region, rows, onDuplicate?)
 * PATCH  /api/customers/assign             -> giao hội viên cho nhân viên phụ trách (JSON: ids, staffId | null)
 * POST   /api/customers/rescore            -> chấm lại toàn bộ 1 thị trường (không còn nút; xem utils/rescore.js)
 *
 * NHÂN VIÊN PHỤ TRÁCH: mỗi hội viên có assignedTo (id tài khoản Staff, hoặc null = chưa giao).
 *   Staff chỉ xem / chăm sóc hội viên được giao cho mình. Staff tự thêm hội viên thì tự nhận phụ trách.
 *   Admin xem tất cả, lọc được bằng ?staff=<id> hoặc ?staff=none (chưa giao).
 *
 * LUẬT TRÙNG (upload-csv, bulk): "Trùng" = cùng họ tên (không phân biệt hoa/thường, bỏ khoảng trắng thừa) + cùng thị trường.
 *   Chưa gửi onDuplicate mà có trùng -> 409 kèm danh sách tên, chưa lưu gì; gửi lại với 'update' | 'skip'.
 */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const Customer = require('../models/Customer');
const { OUTREACH_STATUSES } = require('../models/Customer');
const User = require('../models/User');
const { verifyToken, requireAdmin } = require('../middleware/auth');
const {
    FEATURES, DEFAULT_REGION, PLANS, AiError, normalizeRegion, pickFeatures,
    predictOne, predictBatch, toPredictionDoc, parseCsv, sendError, FEATURE_LABELS,
} = require('../utils/ai');
const { ACTIVE, ADMIN_LANG, historyPush, regionFilter, rescoreRegion, maybeAutoRescore } = require('../utils/rescore');

// CSV đọc thẳng trong RAM (không tạo file tạm trong uploads/), tối đa 4MB (Vercel nhận tối đa 4,5MB mỗi request)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024 } });
// Bọc multer để lỗi upload (file quá lớn, sai tên trường) trả JSON rõ ràng thay vì lỗi 500
const uploadCsv = (req, res, next) => upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File CSV vượt quá 4MB.' });
    return res.status(400).json({ error: `Lỗi tải file: ${err.message}` });
});

const REGION_NAME = { vn: 'Việt Nam', global: 'Mỹ' };
const LEVELS = ['Cao', 'Trung bình', 'Thấp'];

/** ID MongoDB hợp lệ (24 ký tự hex). Kiểm tra trước khi truy vấn để ID sai trả 404 thay vì lỗi 500. */
const isObjectId = (id) => /^[0-9a-f]{24}$/i.test(String(id));

/* ---------- Nhân viên phụ trách ---------- */
const isStaffUser = (req) => req.user?.role !== 'Admin';
const NOT_YOURS = 'Hội viên này do nhân viên khác phụ trách.';

/** Staff: chỉ hội viên của mình. Admin: tất cả, hoặc lọc theo ?staff=<id> / ?staff=none. */
const ownerFilter = (req) => {
    if (isStaffUser(req)) return { assignedTo: req.user.id };
    const staff = req.query.staff;
    if (staff === 'none') return { assignedTo: null };
    if (isObjectId(staff)) return { assignedTo: staff };
    return {};
};

/** Chặn Staff thao tác trên hội viên không được giao. Trả về hồ sơ (chỉ _id, assignedTo) hoặc ném lỗi 404 / 403. */
const assertAccess = async (req, id) => {
    const c = isObjectId(id) ? await Customer.findById(id).select('_id assignedTo').lean() : null;
    if (!c) throw new AiError(404, 'Không tìm thấy hội viên.');
    if (isStaffUser(req) && String(c.assignedTo || '') !== String(req.user.id)) throw new AiError(403, NOT_YOURS);
    return c;
};

// Các trường thông tin cá nhân Admin được phép sửa (chặn ghi đè _id, prediction, password, ...)
const EDITABLE_FIELDS = ['fullName', 'actualPhoneNumber'];

/** Gói tập phải đúng với thị trường (VN: 1/3/6/12, Quốc tế: 1/6/12). Ô trống để Flask báo "Thiếu ...". */
const checkPlan = (features, region) => {
    const plan = features.Contract_period;
    if (plan === undefined || typeof plan !== 'number') return;
    if (!PLANS[region].includes(plan)) {
        throw new AiError(400, `Gói ${plan} tháng không có ở thị trường ${REGION_NAME[region]}. Chỉ có gói ${PLANS[region].join(', ')} tháng.`,
            [{ field: 'Contract_period', message: `Chỉ có gói ${PLANS[region].join(', ')} tháng.` }]);
    }
};

// --- 1. THÊM HỘI VIÊN MỚI & DỰ BÁO ---
router.post('/', verifyToken, async (req, res) => {
    try {
        const body = req.body || {};
        if (!body.fullName || !String(body.fullName).trim()) throw new AiError(400, 'Vui lòng nhập họ và tên.');

        const region = normalizeRegion(body.region);
        const features = pickFeatures(body);
        checkPlan(features, region);

        const prediction = toPredictionDoc(await predictOne(features, region, ADMIN_LANG));
        const newCustomer = new Customer({
            fullName: String(body.fullName).trim(),
            actualPhoneNumber: body.actualPhoneNumber ? String(body.actualPhoneNumber).trim() : undefined,
            ...features,
            region,
            status: ACTIVE,
            assignedTo: isStaffUser(req) ? req.user.id : null,   // nhân viên tự thêm thì tự nhận phụ trách
            prediction,
            predictionHistory: [prediction],
        });

        const saved = (await newCustomer.save()).toObject();
        delete saved.predictionHistory;
        res.status(201).json({ message: 'Đã thêm hội viên và đánh giá nguy cơ.', customer: saved });
    } catch (error) {
        sendError(res, error, 'Lỗi server khi thêm hội viên.');
    }
});

// --- 2. LẤY DANH SÁCH HỘI VIÊN ---
// Tối ưu tốc độ: lọc theo thị trường ngay trong MongoDB, bỏ các trường màn hình không dùng
// (mật khẩu, lịch sử, lý do/cảnh báo, 6 cột cũ của mô hình 13 cột), dùng .lean() (trả object thường, nhanh hơn).
const LIST_EXCLUDE = [
    '-password', '-username', '-admin_message', '-expectedStartDate',
    '-predictionHistory', '-outreachLog', '-prediction.warnings', '-prediction.protective', '-prediction.flags',
    '-gender', '-Near_Location', '-Partner', '-Promo_friends', '-Phone', '-Avg_additional_charges_total', '-actual_churn', '-__v',
].join(' ');

router.get('/', verifyToken, async (req, res) => {
    try {
        maybeAutoRescore();   // chạy nền, không chờ
        const filter = { ...(req.query.region ? regionFilter(normalizeRegion(req.query.region)) : {}), ...ownerFilter(req) };
        const customers = await Customer.find(filter)
            .select(LIST_EXCLUDE)
            .sort({ createdAt: -1 })
            .lean();
        res.status(200).json(customers);
    } catch (error) {
        sendError(res, error, 'Lỗi khi lấy danh sách hội viên.');
    }
});

// --- 2c. TỔNG QUAN: MongoDB tự đếm, không gửi cả danh sách về trình duyệt ---
// Theo thị trường: { total, Cao, 'Trung bình', Thấp, pending, outreach: {...}, highOutreach: {...} (chỉ Nguy cơ cao),
//   renewed30d } — chỉ màn Tổng quan (Admin) dùng
router.get('/summary', verifyToken, requireAdmin, async (req, res) => {
    try {
        maybeAutoRescore();   // chạy nền, không chờ
        const regionExpr = { $ifNull: ['$region', DEFAULT_REGION] };
        const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const [groups, renewed] = await Promise.all([
            Customer.aggregate([
                { $match: { status: { $ne: 'Hết hạn' } } },
                {
                    $group: {
                        _id: {
                            region: regionExpr,
                            level: { $cond: [{ $in: ['$prediction.risk_level', LEVELS] }, '$prediction.risk_level', 'pending'] },
                            outreach: { $ifNull: ['$outreach.status', 'none'] },
                        },
                        count: { $sum: 1 },
                    },
                },
            ]),
            Customer.aggregate([
                { $match: { 'outreach.status': 'renewed', 'outreach.updatedAt': { $gte: since } } },
                { $group: { _id: regionExpr, count: { $sum: 1 } } },
            ]),
        ]);

        const outreachZero = () => Object.fromEntries(OUTREACH_STATUSES.map((st) => [st, 0]));
        const empty = () => ({
            total: 0, 'Cao': 0, 'Trung bình': 0, 'Thấp': 0, pending: 0,
            outreach: outreachZero(), highOutreach: outreachZero(), renewed30d: 0,
        });
        const result = { vn: empty(), global: empty() };
        groups.forEach(({ _id, count }) => {
            const bucket = result[_id.region] || result[DEFAULT_REGION];
            const st = OUTREACH_STATUSES.includes(_id.outreach) ? _id.outreach : 'none';
            bucket[_id.level] += count;
            bucket.total += count;
            bucket.outreach[st] += count;
            if (_id.level === 'Cao') bucket.highOutreach[st] += count;
        });
        renewed.forEach(({ _id, count }) => { (result[_id] || result[DEFAULT_REGION]).renewed30d += count; });
        res.status(200).json(result);
    } catch (error) {
        sendError(res, error, 'Lỗi khi tổng hợp số liệu.');
    }
});

// --- 3. XÓA HỘI VIÊN ---
router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
    try {
        if (!isObjectId(req.params.id)) return res.status(404).json({ error: 'Không tìm thấy hội viên để xóa.' });
        const deletedCustomer = await Customer.findByIdAndDelete(req.params.id);
        if (!deletedCustomer) return res.status(404).json({ error: 'Không tìm thấy hội viên để xóa.' });
        res.status(200).json({ message: 'Đã xóa hội viên.' });
    } catch (error) {
        sendError(res, error, 'Lỗi server khi xóa hội viên.');
    }
});

// --- 4. CẬP NHẬT & DỰ BÁO LẠI (lịch sử có thêm 1 dòng, không ghi đè) ---
router.put('/:id', verifyToken, async (req, res) => {
    try {
        await assertAccess(req, req.params.id);
        const existing = await Customer.findById(req.params.id).select('region');
        if (!existing) return res.status(404).json({ error: 'Không tìm thấy hội viên.' });

        const body = req.body || {};
        const region = normalizeRegion(body.region || existing.region || DEFAULT_REGION);
        const features = pickFeatures(body);
        checkPlan(features, region);

        const prediction = toPredictionDoc(await predictOne(features, region, ADMIN_LANG));

        const $set = { ...features, region, prediction };
        EDITABLE_FIELDS.forEach((f) => { if (body[f] !== undefined) $set[f] = String(body[f]).trim(); });
        if ($set.fullName === '') throw new AiError(400, 'Họ và tên không được để trống.');

        const updatedCustomer = await Customer.findByIdAndUpdate(
            req.params.id,
            { $set, $push: historyPush(prediction) },
            { new: true, runValidators: true },
        ).select('-predictionHistory -outreachLog');

        res.status(200).json({ message: 'Đã lưu thay đổi và cập nhật đánh giá.', customer: updatedCustomer });
    } catch (error) {
        sendError(res, error, 'Lỗi server khi cập nhật hội viên.');
    }
});

/* ===================== LƯU HÀNG LOẠT + LUẬT TRÙNG ===================== */
const MAX_SAVE_ROWS = 5000;
const DUPLICATE_MODES = ['update', 'skip'];
const NEED_NAME_MSG = 'File cần có cột Họ tên để lưu vào hệ thống.';

/** "  Nguyễn  Văn An " -> "nguyễn văn an" (NFC: gộp dấu tiếng Việt gõ kiểu tổ hợp từ Excel/Mac) */
const nameKey = (name) => String(name || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const normalizeDuplicateMode = (value) => {
    if (value === undefined || value === null || value === '') return undefined;
    const v = String(value).trim().toLowerCase();
    if (!DUPLICATE_MODES.includes(v)) throw new AiError(400, 'onDuplicate chỉ nhận "update" hoặc "skip".');
    return v;
};

/** Map tên (đã chuẩn hóa) -> hồ sơ mới nhất có tên đó, trong cùng thị trường */
const findExistingByName = async (region) => {
    const existing = await Customer.find(regionFilter(region)).select('_id fullName createdAt').sort({ createdAt: 1 }).lean();
    const map = new Map();
    existing.forEach((c) => map.set(nameKey(c.fullName), c)); // sắp tăng dần -> giữ bản mới nhất
    return map;
};

/**
 * Lưu nhiều hội viên của 1 thị trường.
 * items: [{ line, fullName, actualPhoneNumber, source }]  (source = object chứa 7 cột, dạng bất kỳ)
 * Trả về { needsDecision, duplicates } nếu có trùng mà chưa chọn cách xử lý; ngược lại trả kết quả lưu.
 */
const saveMany = async (region, items, onDuplicate) => {
    const existingMap = await findExistingByName(region);

    // 1) Phát hiện trùng TRƯỚC khi gọi AI (chưa lưu gì)
    const seenInFile = new Set();
    const duplicateNames = [];
    items.forEach((it) => {
        const key = nameKey(it.fullName);
        if (!key) return; // dòng không có tên -> sẽ báo lỗi ở bước 3, không xét trùng
        if (existingMap.has(key) || seenInFile.has(key)) duplicateNames.push(String(it.fullName).trim());
        seenInFile.add(key);
    });
    const uniqueDuplicates = [...new Set(duplicateNames)];
    if (uniqueDuplicates.length && !onDuplicate) {
        return { needsDecision: true, duplicateCount: duplicateNames.length, duplicates: uniqueDuplicates.slice(0, 50) };
    }

    // 2) Chấm điểm bằng AI (lý do lưu bằng tiếng Việt)
    const featureRows = items.map((it) => pickFeatures(it.source));
    const results = await predictBatch(featureRows, region, ADMIN_LANG);

    // 3) Chia thành: tạo mới / cập nhật / bỏ qua / lỗi
    const rowErrors = [];
    const newDocs = new Map();     // key -> doc (dòng sau cùng tên trong file: update thì thay, skip thì bỏ)
    const updates = new Map();     // _id -> { $set, prediction }
    let skipped = 0;
    let updatedRows = 0;           // số dòng đi theo nhánh "cập nhật" (kể cả dòng trùng tên ngay trong file)

    results.forEach((r, idx) => {
        const it = items[idx];
        if (!r.ok) {
            rowErrors.push({ line: it.line, fullName: it.fullName || '', message: r.errors.map((e) => e.message).join(' ') });
            return;
        }
        const features = featureRows[idx];
        if (!PLANS[region].includes(features.Contract_period)) {
            rowErrors.push({ line: it.line, fullName: it.fullName || '', message: `Gói ${features.Contract_period} tháng không có ở thị trường ${REGION_NAME[region]}.` });
            return;
        }
        const prediction = toPredictionDoc(r);
        const fullName = String(it.fullName || '').trim();
        const phone = String(it.actualPhoneNumber || '').trim() || undefined;
        const key = nameKey(fullName);

        if (!key) {
            rowErrors.push({ line: it.line, fullName: '', message: 'Thiếu họ tên, không lưu được.' });
            return;
        }

        const existing = existingMap.get(key);
        const isDuplicate = existing || newDocs.has(key);
        if (isDuplicate && onDuplicate === 'skip') { skipped += 1; return; }

        if (existing) {
            const $set = { ...features, prediction };
            if (phone) $set.actualPhoneNumber = phone;
            updates.set(String(existing._id), { $set, prediction });   // trùng nhiều dòng -> dòng sau cùng thắng
            updatedRows += 1;
            return;
        }
        if (isDuplicate) updatedRows += 1;                            // trùng với dòng phía trên trong file -> dòng sau thay dòng trước
        newDocs.set(key, {
            fullName, actualPhoneNumber: phone, ...features, region,
            status: ACTIVE, prediction, predictionHistory: [prediction],
        });
    });

    // 4) Ghi vào MongoDB
    const toInsert = [...newDocs.values()];
    if (toInsert.length) await Customer.insertMany(toInsert, { ordered: false });
    if (updates.size) {
        await Customer.bulkWrite([...updates.entries()].map(([id, u]) => ({
            updateOne: { filter: { _id: id }, update: { $set: u.$set, $push: historyPush(u.prediction) } },
        })));
    }

    return {
        needsDecision: false,
        total: items.length,
        created: toInsert.length,
        updated: updatedRows,
        skipped,
        failed: rowErrors.length,
        rowErrors,
    };
};

/** Gửi kết quả lưu hàng loạt về frontend (409 = cần người dùng chọn Cập nhật / Bỏ qua) */
const sendSaveResult = (res, region, result) => {
    if (result.needsDecision) {
        return res.status(409).json({
            needsDecision: true,
            error: `${result.duplicateCount} dòng trùng tên với hội viên đã có (thị trường ${REGION_NAME[region]}). Chọn Cập nhật hoặc Bỏ qua.`,
            duplicateCount: result.duplicateCount,
            duplicates: result.duplicates,
        });
    }
    const parts = [];
    if (result.created || (!result.updated && !result.skipped)) parts.push(`thêm ${result.created} hội viên mới`);
    if (result.updated) parts.push(`cập nhật ${result.updated} dòng trùng tên`);
    if (result.skipped) parts.push(`bỏ qua ${result.skipped} dòng trùng tên`);
    if (result.failed) parts.push(`${result.failed} dòng lỗi không được lưu`);
    const saved = result.created + result.updated;
    return res.status(saved || result.skipped ? 200 : 422).json({
        message: `Đã ${parts.join(', ')} (thị trường ${REGION_NAME[region]}).`,
        ...(saved || result.skipped ? {} : { error: 'Không có dòng nào hợp lệ để lưu. Xem chi tiết lỗi từng dòng.' }),
        imported: saved,               // giữ tên trường cũ
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
        failed: result.failed,
        rowErrors: result.rowErrors.slice(0, 100), // tối đa 100 lỗi đầu tiên
    });
};

// --- 6. NHẬP HỘI VIÊN TỪ CSV & LƯU NGAY (nút "Tải lên CSV" ở trang Hội viên VN / Quốc tế) ---
router.post('/upload-csv', verifyToken, requireAdmin, uploadCsv, async (req, res) => {
    try {
        if (!req.file) throw new AiError(400, 'Vui lòng chọn một file CSV.');

        const region = normalizeRegion(req.body.region);
        const onDuplicate = normalizeDuplicateMode(req.body.onDuplicate);
        const { headers, rows, missingColumns } = parseCsv(req.file.buffer);

        if (missingColumns.length) {
            throw new AiError(400, `File CSV thiếu ${missingColumns.length} cột bắt buộc: ${missingColumns.map((c) => FEATURE_LABELS[c] || c).join(', ')}. Hãy dùng file mẫu.`);
        }
        if (rows.length > MAX_SAVE_ROWS) throw new AiError(413, `Tối đa ${MAX_SAVE_ROWS} dòng mỗi lần (file có ${rows.length} dòng).`);
        if (!headers.includes('fullName')) throw new AiError(400, NEED_NAME_MSG);

        const items = rows.map((row) => ({
            line: row.__line, fullName: row.fullName, actualPhoneNumber: row.actualPhoneNumber, source: row,
        }));
        sendSaveResult(res, region, await saveMany(region, items, onDuplicate));
    } catch (error) {
        sendError(res, error, 'Lỗi khi xử lý file CSV.');
    }
});

// --- 6b. "LƯU TẤT CẢ" TỪ TRANG DỰ BÁO (đã xem kết quả trước, giờ mới lưu) ---
// Body: { region, onDuplicate?, rows: [{ line, fullName, actualPhoneNumber, input: {7 cột} }] }
router.post('/bulk', verifyToken, requireAdmin, async (req, res) => {
    try {
        const body = req.body || {};
        const region = normalizeRegion(body.region);
        const onDuplicate = normalizeDuplicateMode(body.onDuplicate);
        if (!Array.isArray(body.rows) || !body.rows.length) throw new AiError(400, 'Không có dòng nào để lưu.');
        if (body.rows.length > MAX_SAVE_ROWS) throw new AiError(413, `Tối đa ${MAX_SAVE_ROWS} dòng mỗi lần.`);
        if (!body.rows.some((r) => nameKey(r?.fullName))) throw new AiError(400, NEED_NAME_MSG);

        const items = body.rows.map((r, idx) => ({
            line: r?.line ?? idx + 2,
            fullName: r?.fullName,
            actualPhoneNumber: r?.actualPhoneNumber,
            source: r?.input || r || {},
        }));
        sendSaveResult(res, region, await saveMany(region, items, onDuplicate));
    } catch (error) {
        sendError(res, error, 'Lỗi khi lưu danh sách hội viên.');
    }
});

/* ===================== CẦN CHĂM SÓC (4.4) + CHẤM ĐIỂM NGAY (4.3) ===================== */
const CARE_DEFAULT_LIMIT = 50;
const CARE_MAX_LIMIT = 500;

/**
 * "Mới lên Cao": lần dự báo TRƯỚC là Thấp/Trung bình, lần GẦN NHẤT là Cao.
 * history: mảng predictionHistory (chỉ cần 2 phần tử cuối).
 */
const isNewlyHigh = (history = []) => {
    if (history.length < 2) return false;
    const prev = history[history.length - 2]?.risk_level;
    const last = history[history.length - 1]?.risk_level;
    return last === 'Cao' && (prev === 'Thấp' || prev === 'Trung bình');
};

// --- 8. DANH SÁCH ƯU TIÊN CHĂM SÓC: Nguy cơ cao trước, rồi Cần lưu ý; cùng mức thì điểm cao hơn / sắp hết hạn hơn đứng trước ---
// GET /api/customers/care?region=vn&levels=Cao,Trung bình&limit=200
router.get('/care', verifyToken, async (req, res) => {
    try {
        const region = normalizeRegion(req.query.region);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || CARE_DEFAULT_LIMIT, 1), CARE_MAX_LIMIT);
        const wanted = String(req.query.levels || 'Cao,Trung bình').split(',').map((x) => x.trim())
            .filter((x) => ['Cao', 'Trung bình'].includes(x));
        const levels = wanted.length ? wanted : ['Cao'];

        maybeAutoRescore();   // chạy nền, không chờ
        const members = await Customer.find({
            ...regionFilter(region), ...ownerFilter(req), status: ACTIVE, 'prediction.risk_level': { $in: levels },
        })
            .select({
                assignedTo: 1, fullName: 1, actualPhoneNumber: 1, Contract_period: 1, Month_to_end_contract: 1,
                Avg_class_frequency_current_month: 1, Avg_class_frequency_total: 1,
                'prediction.probability_percent': 1, 'prediction.risk_level': 1, 'prediction.factors': 1,
                'prediction.reasons': 1, 'prediction.last_predicted_at': 1,
                outreach: 1, predictionHistory: { $slice: -2 },
            })
            .lean();

        const rank = { 'Cao': 0, 'Trung bình': 1 };
        const sorted = members.sort((a, b) =>
            rank[a.prediction?.risk_level] - rank[b.prediction?.risk_level]
            || (b.prediction?.probability_percent ?? 0) - (a.prediction?.probability_percent ?? 0)
            || (a.Month_to_end_contract ?? 0) - (b.Month_to_end_contract ?? 0));

        const items = sorted.slice(0, limit).map((c) => ({
            _id: c._id,
            assignedTo: c.assignedTo || null,
            fullName: c.fullName,
            actualPhoneNumber: c.actualPhoneNumber,
            Contract_period: c.Contract_period,
            Month_to_end_contract: c.Month_to_end_contract,
            Avg_class_frequency_current_month: c.Avg_class_frequency_current_month,
            Avg_class_frequency_total: c.Avg_class_frequency_total,
            risk_level: c.prediction?.risk_level,
            probability_percent: c.prediction?.probability_percent,
            topFactor: (c.prediction?.factors || [])[0] || null,
            mainReason: (c.prediction?.reasons || [])[0] || '',
            last_predicted_at: c.prediction?.last_predicted_at,
            newlyHigh: isNewlyHigh(c.predictionHistory),
            outreach: c.outreach || { status: 'none' },
        }));

        res.status(200).json({
            region,
            total: members.length,
            totalHigh: members.filter((c) => c.prediction?.risk_level === 'Cao').length,
            newlyHighCount: members.filter((c) => isNewlyHigh(c.predictionHistory)).length,
            items,
        });
    } catch (error) {
        sendError(res, error, 'Lỗi khi lấy danh sách ưu tiên chăm sóc.');
    }
});

// --- 9. CHẤM LẠI TOÀN BỘ 1 THỊ TRƯỜNG (Admin). Giao diện không còn nút này: việc chấm lại diễn ra tự động
// khi có phiên bản đánh giá mới (utils/rescore.js). Giữ route để gọi tay khi cần.
router.post('/rescore', verifyToken, requireAdmin, async (req, res) => {
    try {
        const region = normalizeRegion((req.body || {}).region);
        const r = await rescoreRegion(region);
        if (!r.total) {
            return res.status(200).json({ message: `Không có hội viên đang hoạt động nào ở thị trường ${REGION_NAME[region]}.`, total: 0, scored: 0, failed: 0 });
        }
        const message = `Đã cập nhật đánh giá ${r.scored} hội viên ${REGION_NAME[region]}: `
            + `${r.counts['Cao']} Nguy cơ cao, ${r.counts['Trung bình']} Cần lưu ý, ${r.counts['Thấp']} Ổn định.`
            + (r.newlyHigh ? ` ${r.newlyHigh} người vừa chuyển sang Nguy cơ cao.` : '')
            + (r.failed ? ` ${r.failed} hội viên thiếu hoặc sai số liệu nên chưa đánh giá được.` : '');
        res.status(200).json({ message, ...r, rowErrors: r.rowErrors.slice(0, 100) });
    } catch (error) {
        sendError(res, error, 'Lỗi khi cập nhật đánh giá.');
    }
});

// --- 10. GIAO HỘI VIÊN CHO NHÂN VIÊN PHỤ TRÁCH (Admin) ---
// body: { ids: [id hội viên], staffId: id tài khoản Staff | null (bỏ giao) }
const MAX_ASSIGN = 5000;
router.patch('/assign', verifyToken, requireAdmin, async (req, res) => {
    try {
        const { ids, staffId } = req.body || {};
        if (!Array.isArray(ids) || !ids.length) throw new AiError(400, 'Chưa chọn hội viên nào.');
        if (ids.length > MAX_ASSIGN) throw new AiError(413, `Tối đa ${MAX_ASSIGN} hội viên mỗi lần.`);
        if (!ids.every(isObjectId)) throw new AiError(400, 'Danh sách hội viên không hợp lệ.');
        let target = null;
        let staffName = '';
        if (staffId) {
            const u = isObjectId(staffId) ? await User.findById(staffId).select('role fullName').lean() : null;
            if (!u || u.role !== 'Staff') throw new AiError(400, 'Chỉ giao được cho tài khoản nhân viên.');
            target = u._id;
            staffName = u.fullName;
        }
        const r = await Customer.updateMany({ _id: { $in: ids } }, { $set: { assignedTo: target } });
        res.status(200).json({
            message: target ? `Đã giao ${r.matchedCount} hội viên cho ${staffName}.` : `Đã bỏ giao ${r.matchedCount} hội viên.`,
            matched: r.matchedCount, updated: r.modifiedCount,
        });
    } catch (error) {
        sendError(res, error, 'Lỗi khi giao hội viên.');
    }
});


/* ===================== CHI TIẾT 1 HỘI VIÊN (đặt cuối để không che các đường dẫn cố định ở trên) ===================== */
const OUTREACH_LOG_LIMIT = 100;
const DETAIL_EXCLUDE = '-password -username -admin_message -expectedStartDate -gender -Near_Location -Partner '
    + '-Promo_friends -Phone -Avg_additional_charges_total -actual_churn -__v';

const loadDetail = async (id) => {
    const customer = await Customer.findById(id).select(DETAIL_EXCLUDE).lean();
    if (!customer) return null;
    return { ...customer, outreachLog: [...(customer.outreachLog || [])].reverse() };
};

// GET /api/customers/:id
router.get('/:id', verifyToken, async (req, res) => {
    try {
        await assertAccess(req, req.params.id);
        const detail = await loadDetail(req.params.id);
        if (!detail) return res.status(404).json({ error: 'Không tìm thấy hội viên.' });
        res.status(200).json(detail);
    } catch (error) {
        sendError(res, error, 'Lỗi khi lấy thông tin hội viên.');
    }
});

// POST /api/customers/:id/rescore -> cập nhật đánh giá 1 hội viên từ chỉ số đang lưu
router.post('/:id/rescore', verifyToken, async (req, res) => {
    try {
        await assertAccess(req, req.params.id);
        const c = await Customer.findById(req.params.id).select(['region', ...FEATURES].join(' ')).lean();
        if (!c) return res.status(404).json({ error: 'Không tìm thấy hội viên.' });
        const region = normalizeRegion(c.region || DEFAULT_REGION);
        const prediction = toPredictionDoc(await predictOne(pickFeatures(c), region, ADMIN_LANG));
        await Customer.updateOne({ _id: c._id }, { $set: { prediction }, $push: historyPush(prediction) });
        res.status(200).json({ message: 'Đã cập nhật đánh giá.', customer: await loadDetail(c._id) });
    } catch (error) {
        sendError(res, error, 'Lỗi khi cập nhật đánh giá.');
    }
});

// PATCH /api/customers/:id/outreach  body: { status, note? }
router.patch('/:id/outreach', verifyToken, async (req, res) => {
    try {
        const { status, note } = req.body || {};
        if (!OUTREACH_STATUSES.includes(status)) throw new AiError(400, 'Trạng thái chăm sóc không hợp lệ.');
        await assertAccess(req, req.params.id);
        const cleanNote = note ? String(note).trim().slice(0, 1000) : undefined;
        const by = req.user?.fullName || 'Nhân viên';
        const at = new Date();
        const updated = await Customer.findByIdAndUpdate(req.params.id, {
            $set: { outreach: { status, updatedAt: at, updatedBy: by } },
            $push: { outreachLog: { $each: [{ status, note: cleanNote, by, at }], $slice: -OUTREACH_LOG_LIMIT } },
        }, { new: true }).select('_id');
        if (!updated) return res.status(404).json({ error: 'Không tìm thấy hội viên.' });
        res.status(200).json({ message: 'Đã cập nhật trạng thái chăm sóc.', customer: await loadDetail(updated._id) });
    } catch (error) {
        sendError(res, error, 'Lỗi khi cập nhật trạng thái chăm sóc.');
    }
});

module.exports = router;
