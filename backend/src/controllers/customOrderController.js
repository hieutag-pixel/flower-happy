// ===== ĐƠN THEO YÊU CẦU (menu "Đặt hoa theo yêu cầu") =====
// Khách chọn 1 kiểu dáng + các loại hoa và số cành. Giá lấy từ database ngay lúc đặt, không qua bước báo giá:
//   tiền hoa = Σ số cành × giá mỗi cành;  tạm tính = phí kiểu dáng + tiền hoa;  tổng = tạm tính + phí giao hàng
const CustomOrder = require('../models/CustomOrder');
const Category = require('../models/Category');
const FlowerType = require('../models/FlowerType');
const Color = require('../models/Color');
const { sendOrderPlacedMail, mailInBackground } = require('../utils/mailer');
const {
  AppError, asyncHandler, getPaging, escapeRegex, orderCodePrefix, orderCode,
  shippingConfig, calcShipping, todayVN, checkDeliveryDate, checkReceiver, checkTimeSlot, applyRefund, withUserLock,
} = require('../utils/helpers');

const LIMITS = { maxTypes: 8, maxStemsPerType: 99, maxStemsTotal: 150 }; // giới hạn một đơn
const LEAD_DAYS = 1; // cần ít nhất 1 ngày để nhập hoa và cắm theo yêu cầu
const CODE_HEAD = 'YC';
// Màu của bó hoa = màu các loại hoa khách chọn (bảng Màu sắc), màu nhiều cành nhất đứng trước.
// Khách không chọn tông màu riêng nữa; server tự ghi vào colorTone để cửa hàng xem nhanh.
const flowerColors = (lines) => {
  const stems = {};
  lines.forEach((l) => { if (l.color) stems[l.color] = (stems[l.color] || 0) + l.stems; });
  return Object.keys(stems).sort((a, b) => stems[b] - stems[a]).join(', ');
};

// Kiểm tra kiểu dáng + danh sách hoa khách gửi, tính tiền từ database.
// body: { style, flowers: [{ flowerType, stems }] }
const calcCustom = async ({ style, flowers }) => {
  const styleDoc = /^[a-f\d]{24}$/i.test(String(style || ''))
    ? await Category.findOne({ _id: style, type: 'style', status: true })
    : null;
  if (!styleDoc) throw new AppError('Vui lòng chọn kiểu dáng');

  if (!Array.isArray(flowers) || !flowers.length) throw new AppError('Vui lòng chọn ít nhất một loại hoa');
  if (flowers.length > LIMITS.maxTypes) throw new AppError(`Chọn tối đa ${LIMITS.maxTypes} loại hoa`);
  const ids = flowers.map((f) => String((f && f.flowerType) || ''));
  if (new Set(ids).size !== ids.length) throw new AppError('Một loại hoa bị chọn trùng');
  if (ids.some((id) => !/^[a-f\d]{24}$/i.test(id))) throw new AppError('Loại hoa không hợp lệ');

  const docs = await FlowerType.find({ _id: { $in: ids }, status: true }).populate('color', 'name');
  const lines = flowers.map((f) => {
    const doc = docs.find((d) => String(d._id) === String(f.flowerType));
    if (!doc) throw new AppError('Có loại hoa đã ngừng bán, vui lòng chọn lại');
    if (!doc.pricePerStem) throw new AppError(`"${doc.name}" chưa có giá, vui lòng chọn loại khác`);
    const stems = Number(f.stems);
    if (!Number.isInteger(stems) || stems < 1 || stems > LIMITS.maxStemsPerType)
      throw new AppError(`Số cành "${doc.name}" phải là số nguyên từ 1 đến ${LIMITS.maxStemsPerType}`);
    const left = doc.stemStock || 0;
    if (!left) throw new AppError(`"${doc.name}" đã hết hàng, vui lòng chọn loại khác`);
    if (stems > left) throw new AppError(`"${doc.name}" chỉ còn ${left} cành`);
    return { flowerType: doc._id, flowerName: doc.name, color: doc.color?.name || '', stems, pricePerStem: doc.pricePerStem };
  });
  const totalStems = lines.reduce((s, l) => s + l.stems, 0);
  if (totalStems > LIMITS.maxStemsTotal) throw new AppError(`Một đơn tối đa ${LIMITS.maxStemsTotal} cành`);

  const flowerTotal = lines.reduce((s, l) => s + l.stems * l.pricePerStem, 0);
  const subTotal = styleDoc.basePrice + flowerTotal;
  const shippingFee = calcShipping(subTotal);
  return {
    style: styleDoc._id,
    styleName: styleDoc.name,
    stylePrice: styleDoc.basePrice,
    flowers: lines,
    totalStems,
    flowerTotal,
    subTotal,
    shippingFee,
    total: subTotal + shippingFee,
  };
};

// ===== Tồn kho cành =====
// Trừ kho từng loại hoa. Mỗi lần trừ có điều kiện "còn đủ cành" nên hai khách đặt cùng lúc không làm kho âm.
// Một loại không đủ thì cộng trả các loại đã trừ rồi báo lỗi.
const takeStems = async (lines) => {
  const done = [];
  for (const l of lines) {
    // eslint-disable-next-line no-await-in-loop
    const r = await FlowerType.updateOne({ _id: l.flowerType, stemStock: { $gte: l.stems } }, { $inc: { stemStock: -l.stems } });
    if (!r.modifiedCount) {
      // eslint-disable-next-line no-await-in-loop
      await returnStems(done);
      // eslint-disable-next-line no-await-in-loop
      const doc = await FlowerType.findById(l.flowerType).select('stemStock');
      throw new AppError(`"${l.flowerName}" chỉ còn ${doc ? doc.stemStock : 0} cành, vui lòng giảm số cành`);
    }
    done.push(l);
  }
};
// Cộng trả số cành vào kho (huỷ đơn, hoặc đặt đơn không thành)
const returnStems = (lines) => Promise.all(lines.map((l) => FlowerType.updateOne({ _id: l.flowerType }, { $inc: { stemStock: l.stems } })));
// Huỷ đơn: chỉ cộng lại kho nếu lúc đặt đã trừ
const restockOrder = async (order) => {
  if (!order.stockDeducted) return;
  await returnStems(order.flowers);
  order.stockDeducted = false;
};

// Mã đơn YC-<ngày><tháng><năm>-<STT>, đánh số riêng với đơn hàng thường
const genCode = async () => {
  const now = new Date();
  const prefix = orderCodePrefix(now, CODE_HEAD);
  const today = await CustomOrder.find({ code: { $regex: `^${prefix}` } }).select('code');
  const last = today.reduce((m, o) => Math.max(m, Number(o.code.slice(prefix.length)) || 0), 0);
  return orderCode(now, last + 1, CODE_HEAD);
};

// GET /api/custom-orders/options - Dữ liệu cho trang đặt theo yêu cầu: kiểu dáng, loại hoa, phí giao, giới hạn
exports.options = asyncHandler(async (req, res) => {
  const [styles, flowers, colors] = await Promise.all([
    Category.find({ type: 'style', status: true }).sort({ basePrice: 1, name: 1 }).select('name slug basePrice description image'),
    FlowerType.find({ status: true, pricePerStem: { $gt: 0 } }).sort({ name: 1 }).select('name color image pricePerStem stemStock').populate('color', 'name').lean(),
    Color.find({ status: { $ne: false } }).select('name hex'), // chỉ màu đang dùng, màu đã ẩn không gửi cho khách
  ]);
  res.json({
    success: true,
    // Trang khách dùng tên màu để vẽ chấm màu: trả color = tên màu (mã màu nằm ở colorId)
    data: { styles, flowers: flowers.map((f) => ({ ...f, colorId: f.color?._id, color: f.color?.name || '' })), colors, shipping: shippingConfig(), limits: LIMITS, minDeliveryDate: todayVN(LEAD_DAYS) },
  });
});

// POST /api/custom-orders/preview  { style, flowers } - Tính tiền trước khi đặt (dùng khi khách thay đổi lựa chọn)
exports.preview = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await calcCustom(req.body) });
});

// POST /api/custom-orders - Khách đặt đơn theo yêu cầu
exports.create = asyncHandler(withUserLock('custom-order', async (req, res) => {
  const b = req.body;
  checkReceiver(b);
  checkDeliveryDate(b.deliveryDate, LEAD_DAYS);
  checkTimeSlot(b.deliveryTimeSlot);
  const calc = await calcCustom(b);
  const data = {
    ...calc,
    user: req.user._id,
    colorTone: flowerColors(calc.flowers),
    note: String(b.note || '').trim().slice(0, 500),
    receiverName: String(b.receiverName).trim(),
    receiverPhone: String(b.receiverPhone).trim(),
    shippingAddress: String(b.shippingAddress).trim(),
    deliveryDate: b.deliveryDate,
    deliveryTimeSlot: String(b.deliveryTimeSlot),
    cardMessage: String(b.cardMessage || '').trim().slice(0, 200),
    paymentMethod: ['BANKING', 'VNPAY'].includes(b.paymentMethod) ? b.paymentMethod : 'COD',
    stockDeducted: true,
  };
  await takeStems(calc.flowers); // trừ kho cành trước, lưu đơn lỗi thì cộng trả lại
  // Hai khách đặt cùng lúc có thể trùng mã (code unique) -> sinh lại và thử lại
  let order;
  try {
    for (let attempt = 0; !order; attempt++) {
      try {
        // eslint-disable-next-line no-await-in-loop
        data.code = await genCode();
        // eslint-disable-next-line no-await-in-loop
        order = await CustomOrder.create(data);
      } catch (e) {
        if (e.code !== 11000 || attempt >= 4) throw e;
      }
    }
  } catch (e) {
    await returnStems(calc.flowers);
    throw e;
  }
  mailInBackground(sendOrderPlacedMail(req.user, order, 'custom'), `xác nhận đơn ${order.code}`, req.user.email);
  res.status(201).json({ success: true, message: 'Đã gửi đơn đặt hoa theo yêu cầu', data: order });
}));

// GET /api/custom-orders/my?status= - Đơn theo yêu cầu của tôi
exports.myOrders = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  res.json({ success: true, data: await CustomOrder.find(filter).sort({ createdAt: -1 }) });
});

// GET /api/custom-orders/:id - Chi tiết (chủ đơn hoặc admin)
exports.detail = asyncHandler(async (req, res) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) throw new AppError('Không tìm thấy đơn', 404);
  const order = await CustomOrder.findById(req.params.id).populate('user', 'fullName email phone');
  if (!order) throw new AppError('Không tìm thấy đơn', 404);
  if (req.user.role !== 'admin' && String(order.user._id) !== String(req.user._id))
    throw new AppError('Bạn không có quyền xem đơn này', 403);
  res.json({ success: true, data: order });
});

// PUT /api/custom-orders/:id/cancel - Khách huỷ (chỉ khi cửa hàng chưa xác nhận)
exports.cancelByUser = asyncHandler(async (req, res) => {
  const order = await CustomOrder.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new AppError('Không tìm thấy đơn', 404);
  if (order.status !== 'pending') throw new AppError('Chỉ huỷ được đơn đang chờ xác nhận');
  if (order.paymentStatus === 'paid') throw new AppError('Đơn đã thanh toán online. Vui lòng gọi cửa hàng để huỷ và hoàn tiền');
  order.status = 'cancelled';
  order.cancelReason = String(req.body.reason || '').trim() || 'Khách hàng huỷ';
  await restockOrder(order);
  await order.save();
  res.json({ success: true, message: 'Đã huỷ đơn', data: order });
});

// ===== ADMIN =====
// GET /api/custom-orders?status=&paymentStatus=&q=&sort=asc|desc&page=
exports.adminList = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPaging(req.query, 15);
  const filter = {};
  if (CustomOrder.STATUS.includes(req.query.status)) filter.status = req.query.status;
  if (['unpaid', 'paid'].includes(req.query.paymentStatus)) filter.paymentStatus = req.query.paymentStatus;
  if (req.query.q) {
    const r = { $regex: escapeRegex(req.query.q), $options: 'i' };
    filter.$or = [{ code: r }, { receiverName: r }, { receiverPhone: r }];
  }
  const sort = { createdAt: req.query.sort === 'desc' ? -1 : 1 };
  const [data, total] = await Promise.all([
    CustomOrder.find(filter).populate('user', 'fullName email').sort(sort).skip(skip).limit(limit),
    CustomOrder.countDocuments(filter),
  ]);
  res.json({ success: true, data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

// Luồng trạng thái: có thêm bước "Đang cắm hoa" vì hoa được làm riêng theo đơn
const STATUS_VI = {
  pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', making: 'Đang cắm hoa',
  shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã huỷ',
};
const FLOW = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['making', 'cancelled'],
  making: ['shipping', 'cancelled'],
  shipping: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

// PUT /api/custom-orders/:id/status  { status, cancelReason, paymentStatus, adminNote }
exports.adminUpdateStatus = asyncHandler(async (req, res) => {
  const order = await CustomOrder.findById(req.params.id);
  if (!order) throw new AppError('Không tìm thấy đơn', 404);
  const { status, cancelReason, paymentStatus, adminNote, refundStatus } = req.body;
  if (paymentStatus && !['unpaid', 'paid'].includes(paymentStatus)) throw new AppError('Trạng thái thanh toán không hợp lệ');
  // Đơn đã huỷ thì không sửa trạng thái thanh toán nữa (chỉ còn đánh dấu hoàn tiền)
  // Chỉ đơn chuyển khoản mới đánh dấu tay (COD: tự đã thanh toán khi Hoàn thành; VNPay: cổng thanh toán báo về)
  if (order.status !== 'cancelled' && order.paymentMethod === 'BANKING' && ['unpaid', 'paid'].includes(paymentStatus)) order.paymentStatus = paymentStatus;
  if (status && status !== order.status) {
    if (!STATUS_VI[status]) throw new AppError('Trạng thái đơn không hợp lệ');
    if (!FLOW[order.status].includes(status)) throw new AppError(`Không thể chuyển từ "${STATUS_VI[order.status]}" sang "${STATUS_VI[status] || status}"`);
    order.status = status;
    if (status === 'cancelled') {
      order.cancelReason = String(cancelReason || '').trim() || 'Cửa hàng huỷ';
      await restockOrder(order);
    }
  }
  applyRefund(order, refundStatus);
  if (adminNote !== undefined) order.adminNote = String(adminNote).trim().slice(0, 500);
  if (order.status === 'completed') order.paymentStatus = 'paid'; // giao xong là đã thu tiền
  await order.save();
  res.json({ success: true, message: 'Cập nhật đơn thành công', data: order });
});

exports.calcCustom = calcCustom;
exports.FLOW = FLOW;
