// Các hàm tiện ích dùng chung

// Lỗi có mã HTTP
class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// Bọc controller async để lỗi tự chuyển tới middleware xử lý lỗi
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// "Hoa Hồng Đỏ" -> "hoa-hong-do"
const slugify = (text = '') =>
  text
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

// Escape ký tự đặc biệt khi tìm kiếm bằng RegExp
const escapeRegex = (s = '') => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Lấy page/limit từ query
const getPaging = (query, defaultLimit = 12) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || defaultLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

// ===== Tìm kiếm tiếng Việt không phân biệt dấu và hoa/thường =====
// "hong" khớp "Hồng", "hoa hong do" khớp "Hoa hồng đỏ". Mỗi chữ cái được đổi thành nhóm gồm mọi biến thể có dấu của nó.
const VI = {
  a: 'aàáảãạăằắẳẵặâầấẩẫậ', e: 'eèéẻẽẹêềếểễệ', i: 'iìíỉĩị', o: 'oòóỏõọôồốổỗộơờớởỡợ',
  u: 'uùúủũụưừứửữự', y: 'yỳýỷỹỵ', d: 'dđ',
};
const viSearchRegex = (q) =>
  String(q).trim().split(/\s+/).map((word) =>
    [...word].map((ch) => {
      const base = ch.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace('đ', 'd');
      if (VI[base]) return `[${VI[base]}${VI[base].toUpperCase()}]`;
      return escapeRegex(ch);
    }).join('')).join('\\s+');

// ===== Mã đơn hàng: FH-<ngày><tháng><năm>-<số thứ tự trong ngày> =====
// Ví dụ FH-14112026-003: FH = Flower Happy, 14112026 = đặt ngày 14/11/2026 (giờ Việt Nam), 003 = đơn thứ 3 của ngày đó.
// Đơn theo yêu cầu dùng đầu mã YC (YC-14112026-001), đánh số riêng.
const orderCodePrefix = (date = new Date(), head = 'FH') => {
  const d = new Date(date.getTime() + 7 * 36e5); // đổi sang giờ Việt Nam (UTC+7)
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${head}-${dd}${mm}${d.getUTCFullYear()}-`;
};
const orderCode = (date, seq, head = 'FH') => `${orderCodePrefix(date, head)}${String(seq).padStart(3, '0')}`;

// Phí giao hàng: SHIPPING_FEE (mặc định 30.000đ), miễn phí khi tạm tính từ FREE_SHIP_FROM (mặc định 500.000đ)
const shippingConfig = () => ({ fee: Number(process.env.SHIPPING_FEE || 30000), freeFrom: Number(process.env.FREE_SHIP_FROM || 500000) });
const calcShipping = (subTotal) => {
  const { fee, freeFrom } = shippingConfig();
  return subTotal >= freeFrom ? 0 : fee;
};

// Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD (cộng thêm addDays ngày)
const todayVN = (addDays = 0) => new Date(Date.now() + 7 * 36e5 + addDays * 864e5).toISOString().slice(0, 10);

// Kiểm tra ngày giao: bắt buộc, không sớm hơn hôm nay + minDaysAhead (so theo ngày ở giờ Việt Nam)
const checkDeliveryDate = (deliveryDate, minDaysAhead = 0) => {
  if (!deliveryDate || Number.isNaN(new Date(deliveryDate).getTime())) throw new AppError('Vui lòng chọn ngày giao hàng');
  if (new Date(deliveryDate).toISOString().slice(0, 10) < todayVN(minDaysAhead))
    throw new AppError(minDaysAhead ? `Ngày giao sớm nhất là ${minDaysAhead === 1 ? 'ngày mai' : `${minDaysAhead} ngày sau`}` : 'Ngày giao không được ở quá khứ');
};

// Khung giờ giao hàng cửa hàng nhận (trùng với ô chọn ở trang thanh toán và đặt theo yêu cầu)
const TIME_SLOTS = ['08:00 - 10:00', '10:00 - 12:00', '14:00 - 16:00', '16:00 - 18:00', '18:00 - 20:00'];
const checkTimeSlot = (slot) => {
  if (!TIME_SLOTS.includes(String(slot || ''))) throw new AppError('Vui lòng chọn khung giờ giao trong danh sách');
  return String(slot);
};

// Số điện thoại Việt Nam: 10 số, bắt đầu bằng 0
const isPhone = (v) => /^0\d{9}$/.test(String(v || '').trim());

// Mật khẩu: tối thiểu 8 ký tự, có ít nhất 1 chữ cái và 1 chữ số (trả về câu báo lỗi, hoặc '' nếu đạt)
const PASSWORD_RULE = 'Mật khẩu cần ít nhất 8 ký tự, gồm cả chữ và số';
const passwordError = (v) => {
  const s = String(v || '');
  if (s.length < 8 || !/[A-Za-z]/.test(s) || !/\d/.test(s)) return PASSWORD_RULE;
  return '';
};

// Thông tin người nhận: đủ tên, SĐT 10 số bắt đầu bằng 0, địa chỉ
const checkReceiver = ({ receiverName, receiverPhone, shippingAddress }) => {
  if (!String(receiverName || '').trim() || !String(receiverPhone || '').trim() || !String(shippingAddress || '').trim())
    throw new AppError('Vui lòng nhập đủ thông tin người nhận');
  if (!/^0\d{9}$/.test(String(receiverPhone).trim())) throw new AppError('Số điện thoại người nhận không hợp lệ (10 số, bắt đầu bằng 0)');
};

// Đơn đã thu tiền mà bị huỷ -> chờ hoàn tiền; admin đánh dấu "đã hoàn" khi trả lại tiền cho khách
const applyRefund = (order, refundStatus) => {
  if (order.status !== 'cancelled' || order.paymentStatus !== 'paid') return;
  if (refundStatus === 'done' && order.refundStatus !== 'done') { order.refundStatus = 'done'; order.refundedAt = new Date(); }
  else if (refundStatus === 'pending' || order.refundStatus === 'none' || !order.refundStatus) { order.refundStatus = 'pending'; order.refundedAt = undefined; }
};

// Mỗi tài khoản chỉ chạy một yêu cầu đặt đơn tại một thời điểm: bấm "Đặt hàng" hai lần liền
// (hoặc mạng chậm gửi lại) thì yêu cầu thứ hai bị từ chối thay vì tạo đơn thứ hai.
const runningLocks = new Set();
const withUserLock = (name, fn) => async (req, res, next) => {
  const key = `${name}:${req.user?._id}`;
  if (runningLocks.has(key)) throw new AppError('Đơn của bạn đang được xử lý, vui lòng đợi giây lát', 429);
  runningLocks.add(key);
  try {
    return await fn(req, res, next);
  } finally {
    runningLocks.delete(key);
  }
};

module.exports = {
  AppError, asyncHandler, slugify, escapeRegex, getPaging, orderCodePrefix, orderCode, viSearchRegex,
  shippingConfig, calcShipping, todayVN, checkDeliveryDate, checkReceiver, isPhone, TIME_SLOTS, checkTimeSlot,
  PASSWORD_RULE, passwordError, applyRefund, withUserLock,
};
