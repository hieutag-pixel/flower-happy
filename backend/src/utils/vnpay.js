// Thanh toán online qua VNPay (cổng thanh toán VNPAY, bản 2.1.0) và chế độ giả lập.
//
// Có VNP_TMNCODE + VNP_HASHSECRET trong .env (đăng ký tài khoản sandbox tại sandbox.vnpayment.vn):
//   khách được chuyển sang trang thanh toán thật của VNPay.
// Chưa có (hoặc VNP_SIMULATE=true): dùng trang "VNPay giả lập" của web (/thanh-toan/vnpay-gia-lap).
//   Trang giả lập nhận đúng bộ tham số đã ký như VNPay thật, khách bấm Thành công / Thất bại,
//   máy chủ ký kết quả rồi trả về trang kết quả. Luồng xử lý phía sau giống hệt khi dùng VNPay thật.
const crypto = require('crypto');

const SANDBOX_URL = 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';

const config = () => {
  const tmnCode = (process.env.VNP_TMNCODE || '').trim();
  const secret = (process.env.VNP_HASHSECRET || '').trim();
  const simulated = !tmnCode || !secret || process.env.VNP_SIMULATE === 'true';
  return {
    simulated,
    tmnCode: simulated ? 'GIALAP01' : tmnCode,
    // Chế độ giả lập vẫn ký bằng một khoá bí mật riêng của máy chủ, để trang giả lập không tự sửa được số tiền hay kết quả
    secret: simulated ? `gia-lap-vnpay-${process.env.JWT_SECRET}` : secret,
    payUrl: (process.env.VNP_URL || '').trim() || SANDBOX_URL,
    returnUrl: (process.env.VNP_RETURN_URL || '').trim(), // để trống: tự lấy theo địa chỉ web khách đang mở
  };
};

// Ngày giờ Việt Nam dạng yyyyMMddHHmmss (định dạng VNPay yêu cầu)
const vnTime = (date = new Date()) => {
  const d = new Date(date.getTime() + 7 * 36e5);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
};

// Chuỗi dữ liệu để ký: sắp xếp tên tham số theo bảng chữ cái, giá trị mã hoá URL (khoảng trắng thành +),
// giống code mẫu Node.js của VNPay
const signData = (params) =>
  Object.keys(params)
    .filter((k) => k.startsWith('vnp_') && k !== 'vnp_SecureHash' && k !== 'vnp_SecureHashType' && params[k] !== '' && params[k] != null)
    .sort()
    .map((k) => `${k}=${encodeURIComponent(String(params[k])).replace(/%20/g, '+')}`)
    .join('&');

const sign = (params, secret) => crypto.createHmac('sha512', secret).update(Buffer.from(signData(params), 'utf-8')).digest('hex');

// Ghép tham số + chữ ký thành chuỗi query
const toQuery = (params, secret) => `${signData(params)}&vnp_SecureHash=${sign(params, secret)}`;

// Kiểm tra chữ ký của bộ tham số VNPay gửi về (hoặc trang giả lập gửi lên)
const verify = (query) => {
  const { secret } = config();
  const got = String(query.vnp_SecureHash || '').toLowerCase();
  const want = sign(query, secret);
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
};

// Mã giao dịch gửi VNPay: mã đơn + giờ phút giây, để khách thanh toán lại cùng một đơn vẫn không trùng mã trong ngày
const makeTxnRef = (code) => `${code}-${vnTime().slice(8)}`;
// "FH-05122026-001-143015" -> "FH-05122026-001"
const codeFromTxnRef = (ref = '') => String(ref).split('-').slice(0, 3).join('-');

// Tạo đường dẫn thanh toán cho một đơn. returnUrl: trang kết quả của web khách
function buildPaymentUrl({ txnRef, amount, orderInfo, ipAddr, returnUrl, giaLapUrl }) {
  const c = config();
  const now = new Date();
  const params = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: c.tmnCode,
    vnp_Amount: Math.round(amount) * 100, // VNPay tính theo đơn vị 1/100 đồng
    vnp_CurrCode: 'VND',
    vnp_TxnRef: txnRef,
    vnp_OrderInfo: orderInfo,
    vnp_OrderType: 'other',
    vnp_Locale: 'vn',
    vnp_ReturnUrl: c.returnUrl || returnUrl,
    vnp_IpAddr: ipAddr || '127.0.0.1',
    vnp_CreateDate: vnTime(now),
    vnp_ExpireDate: vnTime(new Date(now.getTime() + 15 * 60e3)), // link thanh toán hết hạn sau 15 phút
  };
  const base = c.simulated ? giaLapUrl : c.payUrl;
  return { url: `${base}?${toQuery(params, c.secret)}`, simulated: c.simulated };
}

// Trang giả lập: dựng bộ tham số VNPay trả về sau khi khách bấm Thành công / Thất bại, có ký như VNPay thật
// method: 'atm' (thẻ ngân hàng) | 'qr' (quét mã VNPAY-QR bằng app ngân hàng)
function simulateReturn(params, success, method = 'atm') {
  const c = config();
  const now = new Date();
  const qr = method === 'qr';
  const result = {
    vnp_Amount: params.vnp_Amount,
    vnp_BankCode: success ? (qr ? 'VNPAYQR' : 'NCB') : '',
    vnp_BankTranNo: success ? `VNP${vnTime(now)}` : '',
    vnp_CardType: success ? (qr ? 'QRCODE' : 'ATM') : '',
    vnp_OrderInfo: params.vnp_OrderInfo,
    vnp_PayDate: vnTime(now),
    vnp_ResponseCode: success ? '00' : '24', // 24: khách huỷ giao dịch
    vnp_TmnCode: params.vnp_TmnCode,
    vnp_TransactionNo: success ? String(Math.floor(10000000 + Math.random() * 89999999)) : '0',
    vnp_TransactionStatus: success ? '00' : '02',
    vnp_TxnRef: params.vnp_TxnRef,
  };
  return `${params.vnp_ReturnUrl}?${toQuery(result, c.secret)}`;
}

// Đơn đã trả bằng link này: dựng lại kết quả đã ký từ thông tin lưu trong đơn, để máy tính đang mở
// trang QR chuyển sang trang kết quả sau khi khách quét và trả tiền trên điện thoại
function paidReturnUrl(params, v) {
  const c = config();
  const result = {
    vnp_Amount: params.vnp_Amount,
    vnp_BankCode: v.bankCode || '',
    vnp_BankTranNo: `VNP${v.payDate || ''}`,
    vnp_CardType: v.bankCode === 'VNPAYQR' ? 'QRCODE' : 'ATM',
    vnp_OrderInfo: params.vnp_OrderInfo,
    vnp_PayDate: v.payDate || '',
    vnp_ResponseCode: '00',
    vnp_TmnCode: params.vnp_TmnCode,
    vnp_TransactionNo: v.transactionNo || '',
    vnp_TransactionStatus: '00',
    vnp_TxnRef: params.vnp_TxnRef,
  };
  return `${params.vnp_ReturnUrl}?${toQuery(result, c.secret)}`;
}

// Ý nghĩa mã lỗi VNPay hay gặp (vnp_ResponseCode)
const RESPONSE_TEXT = {
  '00': 'Thanh toán thành công',
  '07': 'Giao dịch bị nghi ngờ gian lận, vui lòng liên hệ cửa hàng',
  '09': 'Thẻ/tài khoản chưa đăng ký dịch vụ Internet Banking',
  10: 'Xác thực thông tin thẻ/tài khoản sai quá 3 lần',
  11: 'Hết thời gian chờ thanh toán, vui lòng thanh toán lại',
  12: 'Thẻ/tài khoản bị khoá',
  13: 'Nhập sai mật khẩu xác thực giao dịch (OTP)',
  24: 'Bạn đã huỷ thanh toán',
  51: 'Tài khoản không đủ số dư',
  65: 'Tài khoản đã vượt quá hạn mức giao dịch trong ngày',
  75: 'Ngân hàng thanh toán đang bảo trì',
  79: 'Nhập sai mật khẩu thanh toán quá số lần quy định',
};
const responseText = (code) => RESPONSE_TEXT[code] || `Thanh toán không thành công (mã ${code || '?'})`;

module.exports = { config, buildPaymentUrl, simulateReturn, paidReturnUrl, verify, makeTxnRef, codeFromTxnRef, responseText };
