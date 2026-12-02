const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// [F01] POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { identifier, phone, email, password } = req.body;
    const loginKey = (identifier || phone || email || '').trim();

    // 1. Validate đầu vào không được để trống
    if (!loginKey || !password) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ số điện thoại/email và mật khẩu.',
      });
    }

    // 2. Tìm tài khoản theo SĐT hoặc Email
    const user = await User.findOne({
      $or: [
        { phone: loginKey },
        { email: loginKey.toLowerCase() },
      ],
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác.',
      });
    }

    // 3. So khớp mật khẩu với chuỗi hash trong MongoDB
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản hoặc mật khẩu không chính xác.',
      });
    }

    // 4. Tạo JWT Token chứa đúng 3 trường chuẩn AI_RULES
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
        fullName: user.fullName,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công.',
      data: {
        token,
        user: {
          _id: user._id,
          fullName: user.fullName,
          phone: user.phone,
          email: user.email,
          role: user.role,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// [F01] GET /api/auth/me
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy thông tin người dùng.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Lấy thông tin tài khoản thành công.',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// [F02] PUT /api/auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword, confirmPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Vui lòng nhập đầy đủ mật khẩu cũ và mật khẩu mới.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu mới phải có tối thiểu 6 ký tự.',
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu mới và xác nhận mật khẩu không khớp.',
      });
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy tài khoản.',
      });
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Mật khẩu cũ không chính xác.',
      });
    }

    // LƯU Ý: Nếu server/models/User.js ĐÃ CÓ hook pre('save') tự hash thì chỉ viết: user.password = newPassword;
    // Nếu KHÔNG CÓ hook pre('save') thì giữ nguyên 2 dòng bcrypt bên dưới:
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Đổi mật khẩu thành công.',
      data: null,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { login, getMe, changePassword };