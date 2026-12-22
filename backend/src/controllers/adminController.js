const User = require('../models/User');
const Order = require('../models/Order');
const CustomOrder = require('../models/CustomOrder');
const Product = require('../models/Product');
const Discount = require('../models/Discount');
const Review = require('../models/Review');
const Cart = require('../models/Cart');
const Address = require('../models/Address');
const { AppError, asyncHandler, escapeRegex, getPaging } = require('../utils/helpers');

// ===== Quản lý người dùng: xem, khoá, tìm kiếm, phân trang =====
exports.listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query, 15);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) {
    const r = { $regex: escapeRegex(req.query.q), $options: 'i' };
    filter.$or = [{ fullName: r }, { email: r }, { phone: r }];
  }
  const [data, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

exports.toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('Không tìm thấy người dùng', 404);
  if (user._id.toString() === req.user._id.toString()) throw new AppError('Không thể tự khoá tài khoản của mình');
  user.status = req.body.status !== undefined ? !!req.body.status : !user.status;
  await user.save();
  res.json({ success: true, message: user.status ? 'Đã mở khoá' : 'Đã khoá tài khoản', data: user });
});

// DELETE /api/admin/users/:id - Xoá hẳn tài khoản khách cùng mọi dữ liệu của khách:
// giỏ hàng, sổ địa chỉ, đơn hàng (mua sẵn + theo yêu cầu), đánh giá. Không khôi phục được.
// Khách còn đơn chưa xong (chưa hoàn thành, chưa huỷ) thì không cho xoá, phải xử lý đơn trước.
exports.deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('Không tìm thấy người dùng', 404);
  if (user._id.toString() === req.user._id.toString()) throw new AppError('Không thể tự xoá tài khoản của mình');
  if (user.role === 'admin') throw new AppError('Không xoá được tài khoản quản trị');
  const open = { user: user._id, status: { $nin: ['completed', 'cancelled'] } };
  const [openShop, openCustom] = await Promise.all([Order.countDocuments(open), CustomOrder.countDocuments(open)]);
  if (openShop + openCustom) {
    throw new AppError(`Khách này còn ${openShop + openCustom} đơn chưa xong (chưa hoàn thành hoặc chưa huỷ). Hãy hoàn thành hoặc huỷ các đơn đó trước khi xoá tài khoản.`);
  }
  // Trả lại lượt dùng mã giảm giá của các đơn (không tính đơn đã huỷ, vì huỷ đã trả lượt rồi)
  const used = await Order.aggregate([
    { $match: { user: user._id, discount: { $ne: null }, status: { $ne: 'cancelled' } } },
    { $group: { _id: '$discount', n: { $sum: 1 } } },
  ]);
  await Promise.all(used.map((u) => Discount.updateOne({ _id: u._id }, { $inc: { usedCount: -u.n } })));
  const [orders, customOrders, reviews] = await Promise.all([
    Order.deleteMany({ user: user._id }),
    CustomOrder.deleteMany({ user: user._id }),
    Review.deleteMany({ user: user._id }),
    Cart.deleteMany({ user: user._id }),
    Address.deleteMany({ user: user._id }),
    Discount.updateMany({ assignedUsers: user._id }, { $pull: { assignedUsers: user._id } }),
  ]);
  await User.deleteOne({ _id: user._id });
  const n = orders.deletedCount + customOrders.deletedCount;
  res.json({ success: true, message: `Đã xoá tài khoản ${user.email}${n ? `, ${n} đơn hàng` : ''}${reviews.deletedCount ? `, ${reviews.deletedCount} đánh giá` : ''}` });
});

// ===== Báo cáo & thống kê =====
// GET /api/admin/stats?period=day|month|year&from=YYYY-MM-DD&to=YYYY-MM-DD
exports.stats = asyncHandler(async (req, res) => {
  const period = ['day', 'month', 'year'].includes(req.query.period) ? req.query.period : 'day';
  const to = req.query.to ? new Date(`${req.query.to}T23:59:59`) : new Date();
  const from = req.query.from
    ? new Date(`${req.query.from}T00:00:00`)
    : new Date(to.getTime() - (period === 'day' ? 30 : period === 'month' ? 365 : 365 * 5) * 864e5);

  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) throw new AppError('Ngày không hợp lệ');
  if (from > to) throw new AppError('Ngày "Từ" phải trước hoặc bằng ngày "đến"');
  const fmt = { day: '%Y-%m-%d', month: '%Y-%m', year: '%Y' }[period];

  // Doanh thu theo ngày/tháng/năm (chỉ đơn hoàn thành) - tính cho cả đơn hàng thường và đơn theo yêu cầu
  const revenueBy = (Model) => Model.aggregate([
    { $match: { status: 'completed', createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: { $dateToString: { format: fmt, date: '$createdAt', timezone: '+07:00' } },
        revenue: { $sum: '$total' },
        orders: { $sum: 1 },
      },
    },
  ]);
  const countBy = (Model) => Model.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);

  // Khách tiềm năng: tổng chi tiêu đơn hoàn thành (cả đơn chính và đơn theo yêu cầu) cao nhất
  const spendBy = (Model) => Model.aggregate([
    { $match: { status: 'completed', user: { $ne: null } } },
    { $group: { _id: '$user', spent: { $sum: '$total' }, orders: { $sum: 1 }, lastOrder: { $max: '$createdAt' } } },
  ]);
  const latest = (Model) => Model.find().sort({ createdAt: -1 }).limit(6)
    .select('code receiverName total status paymentMethod createdAt user').populate('user', 'fullName email').lean();

  const [shopRev, customRev, statusCount, customStatusCount, bestSellers, totalUsers, totalProducts, activeDiscounts,
    newShop, newCustom, newCustomers, shopSpend, customSpend] = await Promise.all([
    revenueBy(Order),
    revenueBy(CustomOrder),
    countBy(Order),
    countBy(CustomOrder),
    Product.find({ deleted: false }).sort({ sold: -1 }).limit(5).select('name images sold stock'), // thumbnail: trường ảo từ ảnh chính
    User.countDocuments({ role: 'client' }),
    Product.countDocuments({ deleted: false }),
    Discount.countDocuments({ status: true, endDate: { $gte: new Date() } }),
    latest(Order),
    latest(CustomOrder),
    User.find({ role: 'client' }).sort({ createdAt: -1 }).limit(5).select('fullName email phone createdAt').lean(),
    spendBy(Order),
    spendBy(CustomOrder),
  ]);

  // Đơn hàng mới: 6 đơn mới nhất của cả hai loại
  const newOrders = [...newShop.map((o) => ({ ...o, type: 'shop' })), ...newCustom.map((o) => ({ ...o, type: 'custom' }))]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 6);
  // Gộp chi tiêu theo khách, lấy 5 khách chi nhiều nhất
  const spend = {};
  [...shopSpend, ...customSpend].forEach((r) => {
    const k = (spend[r._id] ||= { _id: r._id, spent: 0, orders: 0, lastOrder: r.lastOrder });
    k.spent += r.spent; k.orders += r.orders;
    if (r.lastOrder > k.lastOrder) k.lastOrder = r.lastOrder;
  });
  const top = Object.values(spend).sort((a, b) => b.spent - a.spent).slice(0, 5);
  const people = await User.find({ _id: { $in: top.map((t) => t._id) }, role: 'client' }).select('fullName email phone').lean();
  const potentialCustomers = top
    .map((t) => ({ ...t, user: people.find((u) => String(u._id) === String(t._id)) }))
    .filter((t) => t.user);

  // Gộp 2 loại đơn theo từng mốc thời gian (biểu đồ hiện tổng, tooltip tách riêng)
  const byKey = {};
  const add = (rows, field) => rows.forEach((r) => {
    const k = (byKey[r._id] ||= { _id: r._id, revenue: 0, orders: 0, shopRevenue: 0, customRevenue: 0 });
    k.revenue += r.revenue;
    k.orders += r.orders;
    k[field] += r.revenue;
  });
  add(shopRev, 'shopRevenue');
  add(customRev, 'customRevenue');
  const revenue = Object.values(byKey).sort((a, b) => a._id.localeCompare(b._id));
  const sum = (rows, f) => rows.reduce((s, r) => s + r[f], 0);

  res.json({
    success: true,
    data: {
      range: { from, to, period },
      summary: {
        revenue: sum(revenue, 'revenue'),
        shopRevenue: sum(shopRev, 'revenue'),
        customRevenue: sum(customRev, 'revenue'),
        completedOrders: sum(shopRev, 'orders'),
        completedCustomOrders: sum(customRev, 'orders'),
        totalUsers,
        totalProducts,
        activeDiscounts,
      },
      revenue,
      statusCount: Object.fromEntries(statusCount.map((s) => [s._id, s.count])),
      customStatusCount: Object.fromEntries(customStatusCount.map((s) => [s._id, s.count])),
      bestSellers,
      newOrders,
      newCustomers,
      potentialCustomers,
    },
  });
});

// ===== Quản lý đánh giá: xem, ẩn/hiện, xoá =====
exports.listReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query, 15);
  const filter = {};
  if (req.query.rating) filter.rating = Number(req.query.rating);
  if (req.query.status === 'hidden') filter.status = false;
  if (req.query.status === 'shown') filter.status = true;
  if (req.query.q) filter.comment = { $regex: escapeRegex(req.query.q), $options: 'i' };
  const [data, total] = await Promise.all([
    Review.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit)
      .populate('user', 'fullName email').populate('product', 'name slug'),
    Review.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

exports.toggleReviewStatus = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('Không tìm thấy đánh giá', 404);
  review.status = req.body.status !== undefined ? !!req.body.status : !review.status;
  await review.save();
  res.json({ success: true, message: review.status ? 'Đã hiện đánh giá' : 'Đã ẩn đánh giá', data: review });
});

exports.deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) throw new AppError('Không tìm thấy đánh giá', 404);
  res.json({ success: true, message: 'Đã xoá đánh giá' });
});
