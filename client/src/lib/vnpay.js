// Thanh toán VNPay: xin link thanh toán cho một đơn rồi chuyển trình duyệt sang đó.
// Máy chủ chưa cấu hình VNPay thì link dẫn tới trang "VNPay giả lập" của web (/thanh-toan/vnpay-gia-lap).
import { api } from './api.js';

// type: 'shop' (đơn mua sẵn) | 'custom' (đơn theo yêu cầu); id: _id của đơn
export async function payWithVnpay(type, id) {
  const { data } = await api('/payments/vnpay', { method: 'POST', body: { type, id } });
  window.location.assign(data.url);
}

// "20261205143015" -> Date (giờ Việt Nam)
export function vnpDate(s) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(s || '');
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+07:00`) : null;
}
