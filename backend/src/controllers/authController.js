const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Address = require('../models/Address');
const { AppError, asyncHandler, isPhone, passwordError } = require('../utils/helpers');
const { sendWelcomeMail, sendPasswordChangedMail, mailInBackground } = require('../utils/mailer');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// POST /api/auth/register - Đăng ký
exports.register = asyncHandler(async (req, res) => {
  const { fullName, email, password, phone } = req.body;
  const address = String(req.body.address || '').trim(); // địa chỉ giao hàng -> thành địa chỉ mặc định trong sổ địa chỉ
  if (!fullName || !email || !password) throw new AppError('Vui lòng nhập đủ họ tên, email, mật khẩu');
  if (!phone) throw new AppError('Vui lòng nhập số điện thoại');
  if (!isPhone(phone)) throw new AppError('Số điện thoại không hợp lệ (10 số, bắt đầu bằng 0)');
  if (!address) throw new AppError('Vui lòng nhập địa chỉ giao hàng');
  if (passwordError(password)) throw new AppError(passwordError(password));
  const exists = await User.findOne({ email: String(email).toLowerCase() });
  if (exists) throw new AppError('Email đã được sử dụng');
  const user = await User.create({ fullName, email, password, phone, role: 'client' });
  // Địa chỉ lúc đăng ký thành địa chỉ mặc định: trang thanh toán hiện sẵn, khách không phải nhập lại
  await Address.create({ user: user._id, receiverName: user.fullName, receiverPhone: user.phone, detail: address, isDefault: true });
  // Gửi mail chào mừng ở nền: mail lỗi (sai cấu hình, mất mạng) không làm hỏng việc đăng ký
  mailInBackground(sendWelcomeMail(user), 'chào mừng', user.email); // không chờ, gửi lỗi vẫn đăng ký được
  res.status(201).json({ success: true, message: 'Đăng ký thành công', token: signToken(user), data: user });
});

// POST /api/auth/login - Đăng nhập
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Vui lòng nhập email và mật khẩu');
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) throw new AppError('Email hoặc mật khẩu không đúng', 401);
  if (!user.status) throw new AppError('Tài khoản đã bị khoá, vui lòng liên hệ cửa hàng', 403);
  res.json({ success: true, message: 'Đăng nhập thành công', token: signToken(user), data: user });
});

// GET /api/auth/me - Thông tin tài khoản
exports.me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});

// PUT /api/auth/me - Cập nhật thông tin
exports.updateMe = asyncHandler(async (req, res) => {
  const { fullName, phone } = req.body;
  if (fullName !== undefined) req.user.fullName = fullName;
  if (phone !== undefined) {
    // Số điện thoại không bắt buộc, nhưng đã nhập thì phải đúng 10 số bắt đầu bằng 0
    if (String(phone).trim() && !isPhone(phone)) throw new AppError('Số điện thoại không hợp lệ (10 số, bắt đầu bằng 0)');
    req.user.phone = String(phone).trim();
  }
  await req.user.save();
  res.json({ success: true, message: 'Cập nhật thông tin thành công', data: req.user });
});

// PUT /api/auth/password - Đổi mật khẩu
exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) throw new AppError('Vui lòng nhập mật khẩu cũ và mới');
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) throw new AppError('Mật khẩu hiện tại không đúng');
  if (passwordError(newPassword)) throw new AppError(passwordError(newPassword));
  if (currentPassword === newPassword) throw new AppError('Mật khẩu mới phải khác mật khẩu hiện tại');
  user.password = newPassword;
  await user.save();
  mailInBackground(sendPasswordChangedMail(user), 'báo đổi mật khẩu', user.email);
  res.json({ success: true, message: 'Đổi mật khẩu thành công' });
});

// ===== Sổ địa chỉ =====
exports.listAddresses = asyncHandler(async (req, res) => {
  const data = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  res.json({ success: true, data });
});

// So sánh địa chỉ không phân biệt hoa/thường và khoảng trắng thừa
const norm = (v) => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
const findSame = async (userId, body, exceptId) => {
  const list = await Address.find({ user: userId, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });
  return list.find((a) => norm(a.receiverName) === norm(body.receiverName) && norm(a.receiverPhone) === norm(body.receiverPhone) && norm(a.detail) === norm(body.detail));
};

exports.createAddress = asyncHandler(async (req, res) => {
  if (!isPhone(req.body.receiverPhone)) throw new AppError('Số điện thoại người nhận không hợp lệ (10 số, bắt đầu bằng 0)');
  // Đã có địa chỉ y hệt thì không lưu thêm bản thứ hai (trang thanh toán tích "Lưu địa chỉ" nhiều lần)
  const same = await findSame(req.user._id, req.body);
  if (same) {
    if (req.body.isDefault && !same.isDefault) {
      await Address.updateMany({ user: req.user._id }, { isDefault: false });
      same.isDefault = true;
      await same.save();
    }
    return res.json({ success: true, message: 'Địa chỉ này đã có trong sổ địa chỉ', data: same, duplicate: true });
  }
  const count = await Address.countDocuments({ user: req.user._id });
  const isDefault = count === 0 || !!req.body.isDefault;
  if (isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  const data = await Address.create({ ...req.body, user: req.user._id, isDefault });
  res.status(201).json({ success: true, data });
});

exports.updateAddress = asyncHandler(async (req, res) => {
  const addr = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!addr) throw new AppError('Không tìm thấy địa chỉ', 404);
  if (req.body.receiverPhone !== undefined && !isPhone(req.body.receiverPhone))
    throw new AppError('Số điện thoại người nhận không hợp lệ (10 số, bắt đầu bằng 0)');
  const merged = { receiverName: addr.receiverName, receiverPhone: addr.receiverPhone, detail: addr.detail, ...req.body };
  if (await findSame(req.user._id, merged, addr._id)) throw new AppError('Địa chỉ này đã có trong sổ địa chỉ');
  if (req.body.isDefault) await Address.updateMany({ user: req.user._id }, { isDefault: false });
  ['receiverName', 'receiverPhone', 'province', 'ward', 'detail', 'isDefault'].forEach((k) => {
    if (req.body[k] !== undefined) addr[k] = req.body[k];
  });
  await addr.save();
  res.json({ success: true, data: addr });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  const addr = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!addr) throw new AppError('Không tìm thấy địa chỉ', 404);
  res.json({ success: true, message: 'Đã xoá địa chỉ' });
});
