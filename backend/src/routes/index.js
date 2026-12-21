// Khai báo toàn bộ đường dẫn API
const express = require('express');
const path = require('path');
const multer = require('multer');
const { protect, optionalAuth, adminOnly } = require('../middleware/auth');
const { AppError } = require('../utils/helpers');

const auth = require('../controllers/authController');
const product = require('../controllers/productController');
const cart = require('../controllers/cartController');
const order = require('../controllers/orderController');
const customOrder = require('../controllers/customOrderController');
const admin = require('../controllers/adminController');
const payment = require('../controllers/paymentController');
const crud = require('../controllers/crudFactory');

const Category = require('../models/Category');
const Flower = require('../models/Flower');
const FlowerType = require('../models/FlowerType');
const Color = require('../models/Color');
const Discount = require('../models/Discount');
const Post = require('../models/Post');
const Banner = require('../models/Banner');

const { toAbsolute } = require('../utils/assetUrl');
const router = express.Router();
const isAdmin = [protect, adminOnly];

// ---------- Tài khoản ----------
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.get('/auth/me', protect, auth.me);
router.put('/auth/me', protect, auth.updateMe);
router.put('/auth/password', protect, auth.changePassword);

router.get('/addresses', protect, auth.listAddresses);
router.post('/addresses', protect, auth.createAddress);
router.put('/addresses/:id', protect, auth.updateAddress);
router.delete('/addresses/:id', protect, auth.deleteAddress);

// ---------- Sản phẩm ----------
router.get('/products', optionalAuth, product.list);
router.get('/products/compare', product.compare);
router.get('/products/:slug', optionalAuth, product.detail);
router.post('/products', isAdmin, product.create);
router.put('/products/:id', isAdmin, product.update);
router.delete('/products/:id', isAdmin, product.remove);
router.get('/products/:id/reviews', product.listReviews);
router.post('/products/:id/reviews', protect, product.createReview);
router.get('/reviews/my', protect, product.myReviews);

// ---------- Loại sản phẩm (thẻ) ----------
const categoryCrud = crud(Category, { slugFrom: 'name', slugFallback: 'the', defaultSort: { type: 1, name: 1 }, queryFilters: { type: 'type' } });
router.get('/categories', optionalAuth, categoryCrud.list);
router.get('/categories/:id', optionalAuth, categoryCrud.detail);
router.post('/categories', isAdmin, categoryCrud.create);
router.put('/categories/:id', isAdmin, categoryCrud.update);
router.delete('/categories/:id', isAdmin, categoryCrud.remove);

// ---------- Hoa (tên giống hoa: Hoa hồng, Cúc tana...) ----------
const baseFlowerCrud = crud(Flower, { defaultSort: { name: 1 } });
router.get('/flowers', optionalAuth, baseFlowerCrud.list);
router.post('/flowers', isAdmin, baseFlowerCrud.create);
router.put('/flowers/:id', isAdmin, baseFlowerCrud.update);
router.delete('/flowers/:id', isAdmin, baseFlowerCrud.remove);

// ---------- Loại hoa = mã hoa + màu (tên hiển thị máy chủ tự ghép) ----------
const flowerCrud = crud(FlowerType, { defaultSort: { name: 1 }, populate: [{ path: 'flower', select: 'name' }, { path: 'color', select: 'name hex' }], queryFilters: { flower: 'flower', color: 'color' } });
// Hoa và màu của loại hoa chọn từ bảng Hoa, bảng Màu sắc (gửi mã). Chưa chọn thì bỏ trống để báo "Chưa chọn ..."
const ensureColor = (req, res, next) => {
  delete req.body.name; // tên hiển thị do máy chủ ghép, không nhận từ form
  ['flower', 'color'].forEach((k) => { if (req.body[k] === '') delete req.body[k]; });
  next();
};
router.get('/flower-types', optionalAuth, flowerCrud.list);
router.post('/flower-types', isAdmin, ensureColor, flowerCrud.create);
router.put('/flower-types/:id', isAdmin, ensureColor, flowerCrud.update);
router.delete('/flower-types/:id', isAdmin, flowerCrud.remove);

// ---------- Màu sắc (màu loại hoa, tông màu ở trang Đặt hoa theo yêu cầu) ----------
const colorCrud = crud(Color, { defaultSort: { name: 1 } });
router.get('/colors', optionalAuth, colorCrud.list);
router.post('/colors', isAdmin, colorCrud.create);
router.put('/colors/:id', isAdmin, colorCrud.update);
router.delete('/colors/:id', isAdmin, colorCrud.remove);

// ---------- Mã giảm giá (admin) ----------
const discountCrud = crud(Discount, { searchField: 'code' });
router.get('/discounts/my', protect, order.myDiscounts); // ví mã giảm giá của khách (trang thanh toán)
router.get('/discounts', isAdmin, discountCrud.list);
router.post('/discounts', isAdmin, discountCrud.create);
router.put('/discounts/:id', isAdmin, discountCrud.update);

// ---------- Bài viết ----------
const postCrud = crud(Post, {
  searchField: 'title',
  slugFrom: 'title',
  slugFallback: 'bai-viet',
  populate: { path: 'author', select: 'fullName' },
  beforeCreate: (data, req) => ({ ...data, author: req.user._id }),
  hardDelete: true,
});
router.get('/posts', optionalAuth, postCrud.list);
router.get('/posts/:id', optionalAuth, postCrud.detail);
router.post('/posts', isAdmin, postCrud.create);
router.put('/posts/:id', isAdmin, postCrud.update);
router.delete('/posts/:id', isAdmin, postCrud.remove);

// ---------- Banner trang chủ (3 banner cố định: admin chỉ sửa, không thêm / xoá) ----------
const bannerCrud = crud(Banner, { searchField: 'title', defaultSort: { order: 1 } });
router.get('/banners', optionalAuth, bannerCrud.list); // khách chỉ thấy banner đang hiện
router.put('/banners/:id', isAdmin, (req, res, next) => {
  req.body = { title: req.body.title, image: req.body.image, url: req.body.url, status: req.body.status }; // không cho đổi thứ tự qua form
  Object.keys(req.body).forEach((k) => req.body[k] === undefined && delete req.body[k]);
  next();
}, bannerCrud.update);

// ---------- Giỏ hàng ----------
router.post('/cart/guest', cart.guestCart); // giỏ của khách chưa đăng nhập (chỉ tính giá, không lưu)
router.get('/cart', protect, cart.getCart);
router.post('/cart/items', protect, cart.addItem);
router.put('/cart/items/:itemId', protect, cart.updateItem);
router.delete('/cart/items/:itemId', protect, cart.removeItem);
router.delete('/cart', protect, cart.clear);

// ---------- Đơn hàng (mua sản phẩm có sẵn) ----------
router.post('/orders/preview', optionalAuth, order.preview); // chưa đăng nhập: gửi kèm items
router.post('/orders', protect, order.create);
router.get('/orders/my', protect, order.myOrders);
router.get('/orders', isAdmin, order.adminList);
router.get('/orders/:id', protect, order.detail);
router.put('/orders/:id/cancel', protect, order.cancelByUser);
router.put('/orders/:id/status', isAdmin, order.adminUpdateStatus);

// ---------- Đơn theo yêu cầu (khách tự chọn kiểu dáng + loại hoa, giá tính ngay, không báo giá) ----------
router.get('/custom-orders/options', customOrder.options);
router.post('/custom-orders/preview', protect, customOrder.preview);
router.post('/custom-orders', protect, customOrder.create);
router.get('/custom-orders/my', protect, customOrder.myOrders);
router.get('/custom-orders', isAdmin, customOrder.adminList);
router.get('/custom-orders/:id', protect, customOrder.detail);
router.put('/custom-orders/:id/cancel', protect, customOrder.cancelByUser);
router.put('/custom-orders/:id/status', isAdmin, customOrder.adminUpdateStatus);

// ---------- Thanh toán online VNPay (thật hoặc giả lập, xem utils/vnpay.js) ----------
router.post('/payments/vnpay', protect, payment.createVnpay);
router.get('/payments/vnpay/return', payment.vnpayReturn);
router.get('/payments/vnpay/ipn', payment.vnpayIpn);
router.post('/payments/vnpay/simulate', payment.vnpaySimulate);
router.post('/payments/vnpay/status', payment.vnpayStatus); // máy tính hỏi: đã quét QR và trả tiền chưa
router.get('/payments/vnpay/lan', payment.vnpayLan);
router.post('/payments/vnpay/qr', payment.vnpayQr); // cấp mã ngắn cho mã QR
router.get('/payments/vnpay/qr/:token', payment.vnpayQrParams); // IP mạng LAN để điện thoại mở được mã QR

// ---------- Quản trị ----------
router.get('/admin/users', isAdmin, admin.listUsers);
router.put('/admin/users/:id/status', isAdmin, admin.toggleUserStatus);
router.delete('/admin/users/:id', isAdmin, admin.deleteUser);
router.get('/admin/stats', isAdmin, admin.stats);
router.get('/admin/reviews', isAdmin, admin.listReviews);
router.put('/admin/reviews/:id/status', isAdmin, admin.toggleReviewStatus);
router.delete('/admin/reviews/:id', isAdmin, admin.deleteReview);

// ---------- Upload ảnh (admin) ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '..', '..', 'uploads'),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype) ? cb(null, true) : cb(new AppError('Chỉ chấp nhận file ảnh')),
});
router.post('/upload', isAdmin, upload.single('image'), (req, res) => {
  if (!req.file) throw new AppError('Chưa chọn ảnh');
  // Trả link tuyệt đối (BASE_URL trong .env); lưu sản phẩm thì máy chủ tự đổi lại thành /uploads/...
  res.status(201).json({ success: true, url: toAbsolute(`/uploads/${req.file.filename}`) });
});

module.exports = router;
