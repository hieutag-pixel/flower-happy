// Định dạng tiền, ngày, nhãn trạng thái dùng chung (chuyển từ common.js của bản cũ)
export const money = (n) => `${Number(n || 0).toLocaleString('vi-VN')}đ`;
export const moneySigned = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${money(Math.abs(n || 0))}`; // +30.000đ / −15.000đ
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('vi-VN') : '');
export const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
export const priceOf = (p) => (p.salePrice != null && p.salePrice < p.originalPrice ? p.salePrice : p.originalPrice);

export const ORDER_STATUS = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã huỷ' };
// Trạng thái đơn theo yêu cầu: có thêm bước "Đang cắm hoa"
export const CUSTOM_STATUS = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', making: 'Đang cắm hoa', shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã huỷ' };
export const PAYMENT = { COD: 'Thanh toán khi nhận hàng', BANKING: 'Chuyển khoản', VNPAY: 'VNPay' };
// Tình trạng thanh toán để hiện cho khách / admin. Đơn đã trả tiền rồi bị huỷ: chờ hoàn hoặc đã hoàn tiền.
export const payState = (o, short = false) => {
  if (o.paymentStatus !== 'paid') return short ? 'Chưa TT' : 'chưa thanh toán';
  if (o.status === 'cancelled') {
    if (o.refundStatus === 'done') return short ? 'Đã hoàn tiền' : 'đã hoàn tiền';
    return short ? 'Chờ hoàn tiền' : 'đã thanh toán, cửa hàng sẽ hoàn tiền';
  }
  return short ? 'Đã TT' : 'đã thanh toán';
};
// Tài khoản nhận chuyển khoản của cửa hàng
export const BANK_INFO = { bank: 'MB Bank', account: '0379543397', owner: 'NGUYỄN PHƯƠNG HIẾU' };
// Một dòng tóm tắt hoa của đơn theo yêu cầu: "20 Hoa hồng đỏ · 3 Hoa baby"
export const customFlowersText = (o) => o.flowers.map((f) => `${f.stems} ${f.flowerName}`).join(' · ');
