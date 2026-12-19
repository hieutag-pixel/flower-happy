const Order = require('../models/Order');
const Product = require('../models/Product');
const Discount = require('../models/Discount');
const Cart = require('../models/Cart');
const { getOrCreateCart, buildCartResponse, buildGuestCart } = require('./cartController');
const { sendOrderPlacedMail, mailInBackground } = require('../utils/mailer');
const {
  AppError, asyncHandler, getPaging, escapeRegex, orderCodePrefix, orderCode, calcShipping, checkDeliveryDate, checkReceiver, checkTimeSlot, applyRefund, withUserLock,
} = require('../utils/helpers');

// Số lần tài khoản đã dùng một mã (không tính đơn đã huỷ vì huỷ đơn thì hoàn lại lượt)
const usedByUser = (discountId, userId) =>
  Order.countDocuments({ user: userId, discount: discountId, status: { $ne: 'cancelled' } });

// Áp dụng mã giảm giá cho tài khoản userId, trả về { discount, amount }.
// userId = null: khách chưa đăng nhập xem thử ở giỏ hàng / thanh toán. Lúc đặt hàng (đã đăng nhập) máy chủ kiểm tra lại đủ.
const applyDiscount = async (code, subTotal, userId) => {
  if (!code) return { discount: null, amount: 0 };
  const discount = await Discount.findOne({ code: String(code).trim().toUpperCase() });
  if (!discount) throw new AppError('Mã giảm giá không tồn tại');
  if (!userId) {
    if (discount.assignedUsers.length) throw new AppError('Mã này dành riêng cho tài khoản được tặng, vui lòng đăng nhập để dùng');
  } else {
    if (!discount.isForUser(userId)) throw new AppError('Mã giảm giá này không áp dụng cho tài khoản của bạn');
    if ((await usedByUser(discount._id, userId)) >= discount.perUserLimit)
      throw new AppError('Bạn đã dùng hết lượt của mã giảm giá này');
  }
  try {
    return { discount, amount: discount.calculate(subTotal) };
  } catch (e) {
    throw new AppError(e.message);
  }
};

// Sinh mã đơn FH-<ngày><tháng><năm>-<STT>: lấy số thứ tự lớn nhất của các đơn trong ngày rồi cộng 1
const genCode = async () => {
  const now = new Date();
  const prefix = orderCodePrefix(now);
  const today = await Order.find({ code: { $regex: `^${prefix}` } }).select('code');
  const last = today.reduce((m, o) => Math.max(m, Number(o.code.slice(prefix.length)) || 0), 0);
  return orderCode(now, last + 1);
};

// Hoàn lại tồn kho khi huỷ đơn
const restock = async (order) => {
  for (const it of order.items) {
    // eslint-disable-next-line no-await-in-loop
    await Product.updateOne({ _id: it.product }, { $inc: { stock: it.quantity, sold: -it.quantity } });
  }
  if (order.discount) await Discount.updateOne({ _id: order.discount }, { $inc: { usedCount: -1 } });
};

// POST /api/orders/preview  { discountCode, items? } - Xem trước tổng tiền ở giỏ hàng và trang thanh toán.
// Chưa đăng nhập: gửi kèm items (giỏ trong trình duyệt) để tính.
exports.preview = asyncHandler(async (req, res) => {
  const cart = req.user ? await buildCartResponse(await getOrCreateCart(req.user._id)) : await buildGuestCart(req.body.items);
  const { discount, amount } = await applyDiscount(req.body.discountCode, cart.subTotal, req.user ? req.user._id : null);
  const shippingFee = calcShipping(cart.subTotal);
  res.json({
    success: true,
    data: {
      subTotal: cart.subTotal,
      shippingFee,
      discountAmount: amount,
      discountCode: discount ? discount.code : '',
      total: Math.max(cart.subTotal + shippingFee - amount, 0),
    },
  });
});

// GET /api/discounts/my - Ví mã giảm giá của tài khoản đang đăng nhập, tính theo giỏ hàng hiện tại.
// Mỗi tài khoản thấy: mã chung + mã cấp riêng cho mình, còn hạn, còn lượt. Mã đủ điều kiện xếp trước (giảm nhiều nhất đứng đầu),
// mã chưa đủ điều kiện kèm số tiền cần mua thêm để trang thanh toán gợi ý.
exports.myDiscounts = asyncHandler(async (req, res) => {
  const cart = await buildCartResponse(await getOrCreateCart(req.user._id));
  const now = new Date();
  const all = await Discount.find({
    status: true,
    startDate: { $lte: now },
    endDate: { $gte: now },
    // Mã tạo trước khi có trường assignedUsers (chưa seed lại) không có trường này -> coi như mã chung
    $or: [{ assignedUsers: { $exists: false } }, { assignedUsers: { $size: 0 } }, { assignedUsers: req.user._id }],
  });
  const data = [];
  for (const d of all) {
    if (d.usedCount >= d.maxUsage) continue; // hết lượt chung
    // eslint-disable-next-line no-await-in-loop
    const used = await usedByUser(d._id, req.user._id);
    if (used >= d.perUserLimit) continue; // tài khoản này đã dùng hết lượt
    const eligible = cart.subTotal >= d.minOrder;
    data.push({
      code: d.code,
      description: d.description,
      type: d.type,
      value: d.value,
      maxDiscount: d.maxDiscount,
      minOrder: d.minOrder,
      endDate: d.endDate,
      personal: d.assignedUsers.length > 0, // mã cấp riêng cho tài khoản
      remaining: Math.min(d.perUserLimit - used, d.maxUsage - d.usedCount), // số lượt tài khoản còn dùng được
      eligible,
      amount: eligible ? d.calculate(cart.subTotal) : 0, // số tiền giảm với giỏ hiện tại
      missing: eligible ? 0 : d.minOrder - cart.subTotal, // cần mua thêm bao nhiêu
      potential: d.potential(cart.subTotal), // số tiền giảm khi đủ điều kiện
    });
  }
  data.sort((a, b) => b.eligible - a.eligible || (a.eligible ? b.amount - a.amount : a.missing - b.missing));
  res.json({ success: true, data, subTotal: cart.subTotal });
});

// POST /api/orders - Đặt hàng từ giỏ
exports.create = asyncHandler(withUserLock('order', async (req, res) => {
  const { receiverName, receiverPhone, shippingAddress, deliveryDate, deliveryTimeSlot, cardMessage, note, discountCode } = req.body;
  const paymentMethod = ['BANKING', 'VNPAY'].includes(req.body.paymentMethod) ? req.body.paymentMethod : 'COD';
  checkReceiver(req.body);
  checkDeliveryDate(deliveryDate); // bắt buộc, không ở quá khứ
  checkTimeSlot(deliveryTimeSlot);

  const cartDoc = await getOrCreateCart(req.user._id);
  const cart = await buildCartResponse(cartDoc);
  if (!cart.items.length) throw new AppError('Giỏ hàng đang trống');
  const bad = cart.items.find((i) => !i.available);
  if (bad) throw new AppError(bad.warning ? `"${bad.product.name}": ${bad.warning}` : `Sản phẩm "${bad.product.name}" không đủ hàng hoặc đã ngừng bán`);

  const { discount, amount } = await applyDiscount(discountCode, cart.subTotal, req.user._id);
  const shippingFee = calcShipping(cart.subTotal);

  // Trừ tồn kho (có điều kiện stock >= số lượng để tránh bán âm kho)
  const done = [];
  for (const i of cart.items) {
    // eslint-disable-next-line no-await-in-loop
    const r = await Product.updateOne(
      { _id: i.product._id, stock: { $gte: i.quantity } },
      { $inc: { stock: -i.quantity, sold: i.quantity } }
    );
    if (!r.modifiedCount) {
      for (const d of done) {
        // eslint-disable-next-line no-await-in-loop
        await Product.updateOne({ _id: d.product._id }, { $inc: { stock: d.quantity, sold: -d.quantity } });
      }
      throw new AppError(`Sản phẩm "${i.product.name}" vừa hết hàng, vui lòng kiểm tra lại giỏ`);
    }
    done.push(i);
  }

  const orderData = {
    code: '',
    user: req.user._id,
    discount: discount ? discount._id : null,
    discountCode: discount ? discount.code : '',
    receiverName,
    receiverPhone,
    shippingAddress,
    deliveryDate: deliveryDate || undefined,
    deliveryTimeSlot,
    cardMessage,
    note,
    // Giá, số cành, giá mỗi cành đều lấy từ buildCartResponse (đã tính lại từ database)
    items: cart.items.map((i) => ({
      product: i.product._id,
      name: i.product.name,
      thumbnail: i.product.thumbnail,
      price: i.price,
      stemChanges: i.stemChanges,
      adjustAmount: i.adjustAmount,
      quantity: i.quantity,
    })),
    subTotal: cart.subTotal,
    shippingFee,
    discountAmount: amount,
    total: Math.max(cart.subTotal + shippingFee - amount, 0),
    paymentMethod,
  };
  // Hai khách đặt cùng lúc có thể nhận trùng số thứ tự -> mã bị trùng (code là unique) thì sinh lại và thử lại
  let order;
  for (let attempt = 0; !order; attempt++) {
    try {
      // eslint-disable-next-line no-await-in-loop
      orderData.code = await genCode();
      // eslint-disable-next-line no-await-in-loop
      order = await Order.create(orderData);
    } catch (e) {
      if (e.code !== 11000 || attempt >= 4) {
        // Tạo đơn thất bại -> hoàn lại tồn kho đã trừ
        for (const d of done) {
          // eslint-disable-next-line no-await-in-loop
          await Product.updateOne({ _id: d.product._id }, { $inc: { stock: d.quantity, sold: -d.quantity } });
        }
        throw e;
      }
    }
  }

  if (discount) await Discount.updateOne({ _id: discount._id }, { $inc: { usedCount: 1 } });
  await Cart.updateOne({ user: req.user._id }, { items: [] });

  mailInBackground(sendOrderPlacedMail(req.user, order, 'shop'), `xác nhận đơn ${order.code}`, req.user.email);
  res.status(201).json({ success: true, message: 'Đặt hàng thành công!', data: order });
}));

// GET /api/orders/my - Lịch sử đơn hàng của tôi
exports.myOrders = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  const data = await Order.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, data });
});

// GET /api/orders/:id - Chi tiết đơn (chủ đơn hoặc admin)
exports.detail = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'fullName email phone');
  if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
  if (req.user.role !== 'admin' && order.user._id.toString() !== req.user._id.toString())
    throw new AppError('Bạn không có quyền xem đơn này', 403);
  res.json({ success: true, data: order });
});

// PUT /api/orders/:id/cancel - Khách huỷ đơn (chỉ khi đang chờ xác nhận)
exports.cancelByUser = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
  if (order.status !== 'pending') throw new AppError('Chỉ huỷ được đơn đang chờ xác nhận');
  if (order.paymentStatus === 'paid') throw new AppError('Đơn đã thanh toán online. Vui lòng gọi cửa hàng để huỷ và hoàn tiền');
  order.status = 'cancelled';
  order.cancelReason = req.body.reason || 'Khách hàng huỷ';
  await order.save();
  await restock(order);
  res.json({ success: true, message: 'Đã huỷ đơn hàng', data: order });
});

// ===== ADMIN =====
// GET /api/orders?status=&paymentStatus=unpaid|paid&sort=asc|desc&q=&page=
// Mặc định sắp xếp cũ → mới (asc): khách đặt trước được xác nhận trước
exports.adminList = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query, 15);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (['unpaid', 'paid'].includes(req.query.paymentStatus)) filter.paymentStatus = req.query.paymentStatus;
  if (req.query.q) {
    const r = { $regex: escapeRegex(req.query.q), $options: 'i' };
    filter.$or = [{ code: r }, { receiverName: r }, { receiverPhone: r }];
  }
  const sort = { createdAt: req.query.sort === 'desc' ? -1 : 1 };
  const [data, total] = await Promise.all([
    Order.find(filter).populate('user', 'fullName email').sort(sort).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

// Luồng trạng thái hợp lệ
const FLOW = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const STATUS_VI = {
  pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã huỷ',
};

// PUT /api/orders/:id/status  { status, cancelReason, paymentStatus }
exports.adminUpdateStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
  const { status, cancelReason, paymentStatus, refundStatus } = req.body;
  const wasCancelled = order.status === 'cancelled';
  if (paymentStatus && !['unpaid', 'paid'].includes(paymentStatus)) throw new AppError('Trạng thái thanh toán không hợp lệ');

  // Admin chỉ tự đánh dấu thanh toán cho đơn CHUYỂN KHOẢN (xác nhận đã nhận tiền).
  // COD tự thành "đã thanh toán" khi đơn Hoàn thành; VNPay do cổng thanh toán báo về. Đơn đã huỷ thì chỉ còn đánh dấu hoàn tiền.
  if (!wasCancelled && order.paymentMethod === 'BANKING' && ['unpaid', 'paid'].includes(paymentStatus)) order.paymentStatus = paymentStatus;
  if (status && status !== order.status) {
    if (!STATUS_VI[status]) throw new AppError('Trạng thái đơn không hợp lệ');
    if (!FLOW[order.status].includes(status))
      throw new AppError(`Không thể chuyển từ "${STATUS_VI[order.status]}" sang "${STATUS_VI[status]}"`);
    order.status = status;
    if (status === 'cancelled') {
      order.cancelReason = String(cancelReason || '').trim() || 'Cửa hàng huỷ';
      await restock(order);
    }
  }
  applyRefund(order, refundStatus);
  // Đơn hoàn thành = đã giao và đã thu tiền (COD thu khi giao, chuyển khoản đã nhận trước) -> luôn là "đã thanh toán"
  if (order.status === 'completed') order.paymentStatus = 'paid';
  await order.save();
  res.json({ success: true, message: 'Cập nhật đơn hàng thành công', data: order });
});
