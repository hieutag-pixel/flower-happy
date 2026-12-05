// Thanh toán online VNPay cho cả đơn mua sẵn (mã FH-...) và đơn theo yêu cầu (mã YC-...)
const Order = require('../models/Order');
const CustomOrder = require('../models/CustomOrder');
const { AppError, asyncHandler } = require('../utils/helpers');
const os = require('os');
const crypto = require('crypto');
const vnpay = require('../utils/vnpay');

const modelOf = (type) => (type === 'custom' ? CustomOrder : Order);
const modelOfCode = (code) => (code.startsWith('YC-') ? CustomOrder : Order);

// Địa chỉ web khách đang mở (http://localhost:5173 khi dev, http://localhost:5000 khi đã build).
// Chỉ nhận địa chỉ máy mình hoặc địa chỉ ghi trong CLIENT_URL, để không ai mượn được trang này chuyển khách đi nơi khác.
const clientOrigin = (req) => {
  const allowed = (process.env.CLIENT_URL || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
  // Không có Origin (vài trình duyệt/proxy bỏ đi) thì lấy theo Referer
  let origin = String(req.get('origin') || '').replace(/\/$/, '');
  if (!origin) { try { origin = new URL(req.get('referer') || '').origin; } catch { origin = ''; } }
  // Máy mình: localhost, 127.0.0.1 và [::1] (IPv6), cổng bất kỳ
  if (allowed.includes(origin) || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)) return origin;
  return allowed[0] || `http://localhost:${process.env.PORT || 5000}`;
};

const clientIp = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1').split(',')[0].trim().replace(/^::ffff:/, '');

// POST /api/payments/vnpay  { type: 'shop' | 'custom', id }
// Tạo link thanh toán cho đơn của chính khách. Dùng ngay sau khi đặt hàng và khi khách bấm "Thanh toán lại".
exports.createVnpay = asyncHandler(async (req, res) => {
  const Model = modelOf(req.body.type);
  const order = await Model.findOne({ _id: req.body.id, user: req.user._id });
  if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
  if (order.paymentMethod !== 'VNPAY') throw new AppError('Đơn này không chọn thanh toán qua VNPay');
  if (order.paymentStatus === 'paid') throw new AppError('Đơn đã được thanh toán');
  if (['cancelled', 'completed'].includes(order.status)) throw new AppError('Đơn đã huỷ hoặc đã hoàn thành, không thanh toán được nữa');

  const origin = clientOrigin(req);
  const txnRef = vnpay.makeTxnRef(order.code);
  const { url, simulated } = vnpay.buildPaymentUrl({
    txnRef,
    amount: order.total,
    orderInfo: `Thanh toan don hang ${order.code}`,
    ipAddr: clientIp(req),
    returnUrl: `${origin}/thanh-toan/ket-qua`,
    giaLapUrl: `${origin}/thanh-toan/vnpay-gia-lap`,
  });
  order.set('vnpay.txnRef', txnRef); // lần tạo link gần nhất
  await order.save();
  res.json({ success: true, data: { url, simulated } });
});

// Đối chiếu kết quả VNPay với đơn hàng rồi ghi nhận. Dùng chung cho trang kết quả và IPN.
// Gọi nhiều lần với cùng một kết quả cũng không ghi trùng.
async function applyResult(q) {
  if (!vnpay.verify(q)) return { rsp: '97', message: 'Sai chữ ký, kết quả thanh toán không hợp lệ' };
  const code = vnpay.codeFromTxnRef(q.vnp_TxnRef);
  const order = await modelOfCode(code).findOne({ code });
  if (!order) return { rsp: '01', message: 'Không tìm thấy đơn hàng' };
  const base = { order, type: order.code.startsWith('YC-') ? 'custom' : 'shop' };
  if (Number(q.vnp_Amount) !== Math.round(order.total) * 100) return { ...base, rsp: '04', message: 'Số tiền thanh toán không khớp với đơn' };

  const success = q.vnp_ResponseCode === '00' && (q.vnp_TransactionStatus || '00') === '00';
  if (order.paymentStatus === 'paid') return { ...base, rsp: '02', ok: success, already: true, message: 'Đơn đã được ghi nhận thanh toán' };

  if (success) {
    order.paymentStatus = 'paid';
    order.vnpay = {
      txnRef: q.vnp_TxnRef,
      transactionNo: q.vnp_TransactionNo,
      bankCode: q.vnp_BankCode,
      payDate: q.vnp_PayDate,
      responseCode: q.vnp_ResponseCode,
      simulated: vnpay.config().simulated,
    };
    order.paidAt = new Date();
  } else {
    order.set('vnpay.responseCode', q.vnp_ResponseCode); // giữ lại mã lỗi lần thanh toán gần nhất
  }
  await order.save();
  return { ...base, rsp: '00', ok: success, message: vnpay.responseText(q.vnp_ResponseCode) };
}

// GET /api/payments/vnpay/return?vnp_...  (trang /thanh-toan/ket-qua gọi, chuyển nguyên query VNPay trả về)
exports.vnpayReturn = asyncHandler(async (req, res) => {
  const r = await applyResult(req.query);
  if (!r.order) throw new AppError(r.message);
  if (r.rsp === '04') throw new AppError(r.message);
  res.json({
    success: true,
    data: {
      ok: r.ok,
      message: r.message,
      type: r.type,
      code: r.order.code,
      amount: Number(req.query.vnp_Amount) / 100,
      transactionNo: req.query.vnp_TransactionNo,
      bankCode: req.query.vnp_BankCode,
      payDate: req.query.vnp_PayDate,
      paymentStatus: r.order.paymentStatus,
      simulated: vnpay.config().simulated,
    },
  });
});

// GET /api/payments/vnpay/ipn  (máy chủ VNPay gọi thẳng, cần địa chỉ public; trả đúng định dạng VNPay yêu cầu)
exports.vnpayIpn = async (req, res) => {
  try {
    const r = await applyResult(req.query);
    const text = { '00': 'Confirm Success', '01': 'Order not found', '02': 'Order already confirmed', '04': 'Invalid amount', 97: 'Invalid signature' };
    res.json({ RspCode: r.rsp, Message: text[r.rsp] });
  } catch (e) {
    res.json({ RspCode: '99', Message: 'Unknown error' });
  }
};

// POST /api/payments/vnpay/simulate  { params: {vnp_...}, result: 'success' | 'fail' }
// Chỉ có ở chế độ giả lập: trang giả lập gửi lại bộ tham số đã ký, máy chủ kiểm tra rồi trả link kết quả đã ký.
exports.vnpaySimulate = asyncHandler(async (req, res) => {
  if (!vnpay.config().simulated) throw new AppError('Đang dùng VNPay thật, không có chế độ giả lập', 404);
  const params = req.body.params || {};
  if (!vnpay.verify(params)) throw new AppError('Link thanh toán không hợp lệ hoặc đã bị sửa');
  if (String(params.vnp_ExpireDate || '') < vnpayNow()) throw new AppError('Link thanh toán đã hết hạn (15 phút). Vui lòng thanh toán lại từ trang Đơn hàng của tôi');
  const method = req.body.method === 'qr' ? 'qr' : 'atm';
  res.json({ success: true, data: { url: vnpay.simulateReturn(params, req.body.result === 'success', method) } });
});

// POST /api/payments/vnpay/status  { params: {vnp_...} }
// Trang mã QR trên máy tính hỏi mỗi vài giây: khách đã quét mã và trả tiền trên điện thoại chưa.
// Chỉ trả lời cho bộ tham số đúng chữ ký, nên không ai dò được trạng thái đơn của người khác.
exports.vnpayStatus = asyncHandler(async (req, res) => {
  const params = req.body.params || {};
  if (!vnpay.verify(params)) throw new AppError('Link thanh toán không hợp lệ hoặc đã bị sửa');
  const code = vnpay.codeFromTxnRef(params.vnp_TxnRef);
  const order = await modelOfCode(code).findOne({ code });
  if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
  const v = order.vnpay || {};
  const paid = order.paymentStatus === 'paid' && v.txnRef === params.vnp_TxnRef;
  res.json({ success: true, data: { paid, url: paid ? vnpay.paidReturnUrl(params, v) : null } });
});

// ----- Mã QR ngắn (chỉ chế độ giả lập) -----
// Đường dẫn đã ký rất dài nên mã QR quá dày, camera điện thoại khó quét. Máy chủ giữ bộ tham số đã ký
// trong bộ nhớ và cấp một mã ngắn; mã QR chỉ chứa ".../quet?t=<mã ngắn>". Hết hạn cùng link thanh toán (15 phút).
const qrLinks = new Map(); // mã ngắn -> { params, exp }
const expireMs = (s) => {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(String(s || ''));
  return m ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+07:00`) : 0;
};

// POST /api/payments/vnpay/qr  { params } -> { token }
exports.vnpayQr = asyncHandler(async (req, res) => {
  if (!vnpay.config().simulated) throw new AppError('Chỉ dùng ở chế độ giả lập', 404);
  const params = req.body.params || {};
  if (!vnpay.verify(params)) throw new AppError('Link thanh toán không hợp lệ hoặc đã bị sửa');
  const now = Date.now();
  for (const [k, v] of qrLinks) if (v.exp < now) qrLinks.delete(k); // dọn mã hết hạn
  let token = [...qrLinks].find(([, v]) => v.params.vnp_TxnRef === params.vnp_TxnRef)?.[0];
  if (!token) {
    token = crypto.randomBytes(6).toString('base64url');
    qrLinks.set(token, { params, exp: expireMs(params.vnp_ExpireDate) || now + 15 * 60e3 });
  }
  res.json({ success: true, data: { token } });
});

// GET /api/payments/vnpay/qr/:token -> bộ tham số đã ký (màn hình ví SPay giả lập dùng)
exports.vnpayQrParams = asyncHandler(async (req, res) => {
  const item = qrLinks.get(req.params.token);
  if (!item || item.exp < Date.now()) throw new AppError('Mã QR đã hết hạn hoặc không tồn tại. Hãy quét lại mã trên trang thanh toán', 404);
  res.json({ success: true, data: { params: item.params } });
});

// GET /api/payments/vnpay/lan - địa chỉ IP mạng LAN của máy chạy web (chỉ ở chế độ giả lập),
// để mã QR mở được trên điện thoại cùng wifi (điện thoại không mở được "localhost" của máy tính)
exports.vnpayLan = asyncHandler(async (req, res) => {
  if (!vnpay.config().simulated) throw new AppError('Chỉ dùng ở chế độ giả lập', 404);
  const ips = Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
  // Ưu tiên địa chỉ mạng nhà/wifi thường gặp (192.168..., 10..., 172.16-31...)
  ips.sort((a, b) => Number(!/^192\.168\./.test(a)) - Number(!/^192\.168\./.test(b)));
  res.json({ success: true, data: { ips } });
});

// Giờ Việt Nam yyyyMMddHHmmss để so với hạn link
function vnpayNow() {
  const d = new Date(Date.now() + 7 * 36e5);
  return d.toISOString().replace(/[-:T]/g, '').slice(0, 14);
}
