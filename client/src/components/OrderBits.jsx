// Mảnh giao diện dùng chung cho giỏ hàng, thanh toán, đơn hàng và trang quản trị
import { BANK_INFO, fmtDateTime, money, moneySigned } from '../lib/format.js';
import { vnpDate } from '../lib/vnpay.js';

// Nhãn "Mẫu gốc" / "Mẫu tuỳ chỉnh A, B" + số cành từng loại hoa (chữ nhỏ).
// Số cành khác mẫu gốc được in đậm.
export function VariantInfo({ item }) {
  const parts = item.composition || [];
  return (
    <>
      {item.variantLabel && <span className={item.isCustom ? 'variant custom' : 'variant'}>{item.variantLabel}</span>}
      {parts.length > 0 && (
        <div className="composition">
          Số cành:{' '}
          {parts.map((c, i) => (
            <span key={i}>
              {i > 0 && ' · '}
              {c.stems !== c.defaultStems
                ? <><b>{c.stems} {c.flowerName}</b> <span className="was">(mẫu gốc {c.defaultStems})</span></>
                : `${c.stems} ${c.flowerName}`}
            </span>
          ))}
        </div>
      )}
      {!!item.adjustAmount && <div className="composition">Điều chỉnh so với mẫu gốc: <b>{moneySigned(item.adjustAmount)}</b> / sản phẩm</div>}
    </>
  );
}

// Các loại hoa khách đã chỉnh số cành + tiền chênh lệch (đơn hàng, trang quản trị)
export function StemChanges({ item }) {
  if (!item.stemChanges || !item.stemChanges.length) return null;
  return (
    <div className="stem-changes">
      {item.stemChanges.map((c, i) => (
        <div key={i}>
          {c.flowerName}: {c.defaultStems} → <b>{c.stems}</b> cành{' '}
          <span className="muted">({moneySigned((c.stems - c.defaultStems) * c.pricePerStem)})</span>
        </div>
      ))}
      <div>Điều chỉnh: <b>{moneySigned(item.adjustAmount)}</b> / sản phẩm</div>
    </div>
  );
}

// Khung hướng dẫn chuyển khoản. content: nội dung chuyển khoản (mã đơn); amount: số tiền cần chuyển (nếu đã biết)
// contentHint: chưa có mã đơn (đang ở trang thanh toán) thì hiện dòng giải thích thay cho nội dung
export function BankBox({ content, amount, contentHint }) {
  return (
    <div className="bank-box">
      <b>Thông tin chuyển khoản</b>
      <div>Ngân hàng: <b>{BANK_INFO.bank}</b></div>
      <div>Số tài khoản: <b>{BANK_INFO.account}</b></div>
      <div>Chủ tài khoản: <b>{BANK_INFO.owner}</b></div>
      {amount != null && <div>Số tiền: <b>{money(amount)}</b></div>}
      {content ? <div>Nội dung: <b>{content}</b></div> : <div>Nội dung: <i>{contentHint}</i></div>}
      <div className="hint">Cửa hàng xác nhận thanh toán sau khi nhận được tiền.</div>
    </div>
  );
}

// Ngày theo giờ máy (YYYY-MM-DD) cho ô chọn ngày. Không dùng toISOString vì đó là giờ UTC:
// ở Việt Nam (UTC+7) từ 0h đến 7h sáng, toISOString còn trả ngày hôm qua.
export function localDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 5 khung giờ giao cố định (khớp TIME_SLOTS ở backend)
export const TIME_SLOTS = ['08:00 - 10:00', '10:00 - 12:00', '14:00 - 16:00', '16:00 - 18:00', '18:00 - 20:00'];

// Lựa chọn "Thanh toán online qua VNPay" ở trang Thanh toán và Đặt theo yêu cầu
// Chọn VNPay thì hiện khung hướng dẫn: bấm đặt hàng -> cổng VNPay hiện mã QR để quét
export function VnpayOption({ checked, onChange }) {
  return (
    <>
      <label style={{ fontWeight: 400 }}>
        <input type="radio" name="paymentMethod" value="VNPAY" checked={checked} onChange={onChange} style={{ width: 'auto' }} /> Thanh toán online qua VNPay <span className="muted">(thẻ ATM, QR, ví điện tử)</span>
      </label>
      {checked && (
        <div className="vnp-hint" role="note">
          <span className="vnp-hint-qr" aria-hidden="true"><i /><i /><i /><i /></span>
          <div>
            <b>Thanh toán bằng mã QR</b>
            <p>Bấm nút đặt hàng, cổng VNPay sẽ hiện mã QR kèm đúng số tiền. Quét bằng app ngân hàng hoặc ví SPay (giả lập) rồi xác nhận. Mã QR có hạn 15 phút.</p>
          </div>
        </div>
      )}
    </>
  );
}

// Thông tin giao dịch VNPay của đơn đã thanh toán (khách và trang quản trị)
export function VnpayPaid({ o }) {
  if (o.paymentMethod !== 'VNPAY' || o.paymentStatus !== 'paid' || !o.vnpay?.transactionNo) return null;
  const v = o.vnpay;
  return (
    <div className="composition">
      VNPay: mã giao dịch <b>{v.transactionNo}</b>{v.bankCode ? ` · ${v.bankCode}` : ''}{v.payDate ? ` · ${fmtDateTime(vnpDate(v.payDate))}` : ''}{v.simulated ? ' · giả lập' : ''}
    </div>
  );
}
