/**
 * ĐĂNG NHẬP / TÀI KHOẢN ADMIN & NHÂN VIÊN
 * ---------------------------------------
 * POST   /api/auth/login       -> công khai: đăng nhập, trả token + user
 * POST   /api/auth/register    -> chỉ Admin: tạo tài khoản Admin/Staff (Admin đầu tiên: node seed.js)
 * GET    /api/auth/users       -> chỉ Admin: danh sách tài khoản
 * DELETE /api/auth/users/:id   -> chỉ Admin: xóa tài khoản (không tự xóa chính mình)
 */
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Customer = require('../models/Customer');
const { verifyToken, requireAdmin, signToken, STAFF_ROLES } = require('../middleware/auth');
const loginLimit = require('../middleware/loginLimit');

const STAFF_TOKEN_TTL = '1d'; // Token Admin/Staff sống 1 ngày

// 1. API: TẠO TÀI KHOẢN ADMIN/STAFF (chỉ Admin)
router.post('/register', verifyToken, requireAdmin, async (req, res) => {
    try {
        const { username, password, fullName, role } = req.body || {};

        if (!username || !String(username).trim() || !password || !fullName) {
            return res.status(400).json({ error: 'Vui lòng nhập đủ tên đăng nhập, mật khẩu và họ tên.' });
        }
        if (String(password).length < 6) {
            return res.status(400).json({ error: 'Mật khẩu cần ít nhất 6 ký tự.' });
        }
        const finalRole = role || 'Staff'; // Mặc định là nhân viên nếu không truyền
        if (!STAFF_ROLES.includes(finalRole)) {
            return res.status(400).json({ error: `Vai trò không hợp lệ. Chỉ chấp nhận: ${STAFF_ROLES.join(', ')}.` });
        }

        // Kiểm tra xem tài khoản đã tồn tại chưa
        const existingUser = await User.findOne({ username: String(username).trim() });
        if (existingUser) {
            return res.status(400).json({ error: 'Tên đăng nhập đã được sử dụng.' });
        }

        // Mã hóa mật khẩu
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(String(password), salt);

        const newUser = new User({
            username: String(username).trim(),
            password: hashedPassword,
            fullName,
            role: finalRole,
        });

        await newUser.save();
        res.status(201).json({ message: 'Đã tạo tài khoản.' });
    } catch (error) {
        console.error('Lỗi đăng ký:', error);
        res.status(500).json({ error: 'Lỗi server khi đăng ký.' });
    }
});

// 2. API: ĐĂNG NHẬP
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body || {};
        if (!username || !password) {
            return res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập và mật khẩu.' });
        }

        // Sai quá nhiều lần -> chặn tạm thời, chưa cần tra DB / so mật khẩu
        const waitSeconds = loginLimit.blockedFor(req.ip, username);
        if (waitSeconds > 0) {
            const retryAfterMinutes = Math.ceil(waitSeconds / 60);
            res.set('Retry-After', String(waitSeconds));
            return res.status(429).json({
                error: `Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau ${retryAfterMinutes} phút.`,
                retryAfterMinutes,
            });
        }

        // Đếm lượt thử TRƯỚC khi tra DB / so mật khẩu (xem middleware/loginLimit.js)
        loginLimit.recordAttempt(req.ip, username);

        // Tìm user trong Database
        const user = await User.findOne({ username: String(username).trim() });
        // Không tiết lộ tài khoản có tồn tại hay không
        const isMatch = user ? await bcrypt.compare(String(password), user.password) : false;
        if (!isMatch) {
            return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
        }
        loginLimit.recordSuccess(req.ip, username);

        // Tạo Token chứa thông tin quyền (role)
        const token = signToken({ id: user._id, role: user.role, fullName: user.fullName }, STAFF_TOKEN_TTL);

        res.status(200).json({
            message: 'Đăng nhập thành công!',
            token,
            user: {
                id: user._id,
                username: user.username,
                fullName: user.fullName,
                role: user.role,
            },
        });
    } catch (error) {
        console.error('Lỗi đăng nhập:', error);
        res.status(500).json({ error: 'Lỗi server khi đăng nhập.' });
    }
});

// 3. API: DANH SÁCH TÀI KHOẢN (chỉ Admin)
router.get('/users', verifyToken, requireAdmin, async (req, res) => {
    try {
        const users = await User.find().select('username fullName role createdAt').sort({ createdAt: 1 }).lean();
        res.status(200).json(users);
    } catch (error) {
        console.error('Lỗi lấy tài khoản:', error);
        res.status(500).json({ error: 'Lỗi server khi lấy danh sách tài khoản.' });
    }
});

// 4. API: XÓA TÀI KHOẢN (chỉ Admin, không tự xóa mình)
router.delete('/users/:id', verifyToken, requireAdmin, async (req, res) => {
    try {
        if (String(req.params.id) === String(req.user.id)) {
            return res.status(400).json({ error: 'Không thể xóa tài khoản đang đăng nhập.' });
        }
        if (!/^[0-9a-f]{24}$/i.test(req.params.id)) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
        const deleted = await User.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
        // Hội viên người này đang phụ trách trở về "chưa giao" để quản lý giao lại
        await Customer.updateMany({ assignedTo: deleted._id }, { $set: { assignedTo: null } });
        res.status(200).json({ message: 'Đã xóa tài khoản.' });
    } catch (error) {
        console.error('Lỗi xóa tài khoản:', error);
        res.status(500).json({ error: 'Lỗi server khi xóa tài khoản.' });
    }
});

module.exports = router;
