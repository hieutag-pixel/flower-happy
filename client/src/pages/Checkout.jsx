// Thanh toán: địa chỉ nhận hàng lấy từ sổ địa chỉ (hiện địa chỉ mặc định, bấm Thay đổi để chọn / thêm / sửa),
// ngày giờ giao, thiệp, COD / chuyển khoản / VNPay. Mã giảm giá chọn ở giỏ hàng, ở đây chỉ hiện mã đang dùng.
// Chưa đăng nhập vẫn xem và điền được (giỏ tạm trong trình duyệt). Bấm Đặt hàng mới chuyển sang đăng nhập,
// thông tin đã điền được giữ lại; đăng nhập xong quay về đây, giỏ tạm đã chuyển vào tài khoản.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AddressSection, fullAddress, useAddressBook } from '../components/AddressBook.jsx';
import { BankBox, TIME_SLOTS, VariantInfo, VnpayOption, localDate } from '../components/OrderBits.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { cartDiscount, checkoutDraft, fetchGuestCart, guestCart } from '../lib/guestCart.js';
import { useCustomer, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';
import { validateForm, showFieldError } from '../lib/formMessage.js';
import { payWithVnpay } from '../lib/vnpay.js';

export default function Checkout() {
  useTitle('Thanh toán');
  const navigate = useNavigate();
  const { token } = useCustomer();
  const guest = !token;
  const { refreshCount, merging } = useCart();
  const draft = useRef(undefined);
  if (draft.current === undefined) draft.current = checkoutDraft.take(); // thông tin điền dở trước khi đi đăng nhập
  const d = draft.current || {};
  const [cart, setCart] = useState(null);
  const book = useAddressBook(token); // sổ địa chỉ: địa chỉ mặc định, Thay đổi, thêm / sửa / xoá
  const [payment, setPayment] = useState(d.payment || 'COD');
  const [applied, setApplied] = useState(token ? cartDiscount.get() : ''); // mã chọn ở giỏ hàng
  const [totals, setTotals] = useState(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false); // chặn gửi hai lần liền trước khi nút kịp bị khoá
  const formRef = useRef(null);
  // Giữ lại ngày giờ giao, thiệp, ghi chú, cách trả tiền khi đi đăng nhập rồi quay lại
  const saveDraft = () => {
    const f = formRef.current ? Object.fromEntries(new FormData(formRef.current)) : {};
    checkoutDraft.save({ deliveryDate: f.deliveryDate, deliveryTimeSlot: f.deliveryTimeSlot, cardMessage: f.cardMessage, note: f.note, payment });
  };

  // Tính tiền với mã đang dùng. Lỗi (mã không còn dùng được) thì ném ra để bỏ mã
  const refreshTotals = useCallback(async (code) => {
    const body = { discountCode: token ? code : '' };
    if (!token) body.items = guestCart.read();
    const { data } = await api('/orders/preview', { method: 'POST', body });
    setTotals(data);
  }, [token]);

  useEffect(() => {
    if (merging) return; // vừa đăng nhập: chờ chuyển giỏ tạm vào tài khoản xong
    let alive = true;
    (async () => {
      try {
        if (!token) {
          const c = await fetchGuestCart();
          if (!alive) return;
          if (!c.items.length) { navigate(PATHS.cart, { replace: true }); return; }
          setCart(c);
        } else {
          const { data: c } = await api('/cart');
          if (!alive) return;
          if (!c.items.length) { navigate(PATHS.cart, { replace: true }); return; }
          setCart(c);
        }
        try { await refreshTotals(applied); } catch (e) {
          // Mã mang từ giỏ hàng không còn dùng được: bỏ mã, vẫn tính tiền
          if (applied) toast(`Đã bỏ mã ${applied}: ${e.message}`, 'err');
          else throw e;
          setApplied(''); cartDiscount.set('');
          await refreshTotals('');
        }
      } catch (e) { toast(e.message, 'err'); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, merging]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    const selected = guest ? null : book.require(); // địa chỉ đang chọn; chưa có thì đã báo và mở khung thêm
    if (!guest && !selected) return;
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const f = Object.fromEntries(new FormData(form));

    // Chưa đăng nhập: giữ lại thông tin đã điền rồi chuyển sang đăng nhập, đăng nhập xong quay lại trang này
    if (guest) {
      saveDraft();
      toast('Vui lòng đăng nhập để đặt hàng. Thông tin bạn vừa điền được giữ lại.');
      navigate(`${PATHS.login}?next=${encodeURIComponent(PATHS.checkout)}`);
      return;
    }

    const body = {
      receiverName: selected.receiverName,
      receiverPhone: selected.receiverPhone,
      shippingAddress: fullAddress(selected),
      deliveryDate: f.deliveryDate,
      deliveryTimeSlot: f.deliveryTimeSlot,
      cardMessage: f.cardMessage,
      note: f.note,
      paymentMethod: payment,
      discountCode: applied,
    };
    submitting.current = true;
    setBusy(true);
    try {
      const { data } = await api('/orders', { method: 'POST', body });
      cartDiscount.set('');
      refreshCount();
      if (payment === 'VNPAY') {
        // Đơn đã tạo (giữ hàng, chờ thanh toán) -> sang VNPay. Không lấy được link thì vẫn còn nút thanh toán lại ở trang Đơn hàng
        toast('Đã tạo đơn, đang chuyển sang VNPay...');
        try { await payWithVnpay('shop', data._id); return; } catch (err) { toast(err.message, 'err'); }
      } else toast('Đặt hàng thành công!');
      setTimeout(() => navigate(`${PATHS.orders}?new=${encodeURIComponent(data.code)}`), 900);
    } catch (err) {
      // Lỗi từ server: gắn vào ô liên quan nếu đoán được, không thì báo chung
      const m = err.message;
      const field = /ngày giao/i.test(m) ? 'deliveryDate' : /khung giờ/i.test(m) ? 'deliveryTimeSlot' : null;
      const el = field && form.elements.namedItem(field);
      if (el) { showFieldError(el, m); el.focus(); }
      toast(m, 'err');
      submitting.current = false;
      setBusy(false);
    }
  };

  return (
    <main className="container">
      <h1 className="page-title">Thanh toán</h1>
      <form noValidate className="two-col" onSubmit={onSubmit} ref={formRef}>
        <div className="panel">
          <h3>Địa chỉ nhận hàng</h3>

          <AddressSection book={book} guest={guest} />

          <h3 style={{ marginTop: 18 }}>Thời gian giao</h3>
          <div className="row">
            <div className="field"><label htmlFor="deliveryDate">Ngày giao *</label><input type="date" id="deliveryDate" name="deliveryDate" required min={localDate(0)} defaultValue={d.deliveryDate && d.deliveryDate >= localDate(0) ? d.deliveryDate : localDate(1)} /></div>
            <div className="field">
              <label htmlFor="co-slot">Khung giờ giao</label>
              <select id="co-slot" name="deliveryTimeSlot" defaultValue={d.deliveryTimeSlot || TIME_SLOTS[0]}>{TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}</select>
            </div>
          </div>
          <div className="field"><label htmlFor="co-card">Lời nhắn trên thiệp</label><textarea id="co-card" name="cardMessage" rows="2" maxLength={200} placeholder="Ví dụ: Chúc mừng sinh nhật em yêu!" defaultValue={d.cardMessage || ''} /></div>
          <div className="field"><label htmlFor="co-note">Ghi chú cho cửa hàng</label><textarea id="co-note" name="note" rows="2" defaultValue={d.note || ''} /></div>
          <h3>Phương thức thanh toán</h3>
          <label style={{ fontWeight: 400 }}><input type="radio" name="paymentMethod" value="COD" checked={payment === 'COD'} onChange={() => setPayment('COD')} style={{ width: 'auto' }} /> Thanh toán khi nhận hàng (COD)</label>
          <label style={{ fontWeight: 400 }}><input type="radio" name="paymentMethod" value="BANKING" checked={payment === 'BANKING'} onChange={() => setPayment('BANKING')} style={{ width: 'auto' }} /> Chuyển khoản ngân hàng <span className="muted">(cửa hàng xác nhận thủ công)</span></label>
          <VnpayOption checked={payment === 'VNPAY'} onChange={() => setPayment('VNPAY')} />
          {payment === 'BANKING' && <BankBox amount={totals?.total} contentHint="Mã đơn hàng (dạng FH-ngàythángnăm-số), hiện ngay sau khi bạn bấm Đặt hàng" />}
        </div>
        <div className="panel">
          <h3>Đơn hàng</h3>
          <div>
            {(cart?.items || []).map((i) => (
              <div className="summary-line" style={{ gap: 10 }} key={i._id}>
                <span>{i.product.name} × {i.quantity} <VariantInfo item={i} /></span>
                <span style={{ whiteSpace: 'nowrap' }}>{money(i.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="summary-line"><span>Mã giảm giá</span><span>{applied ? <b>{applied}</b> : <span className="muted">Không dùng</span>}</span></div>
          {!guest && <p className="coupon-hint"><Link to={PATHS.cart}>{applied ? 'Đổi mã ở giỏ hàng' : 'Chọn mã giảm giá ở giỏ hàng'}</Link></p>}
          <div className="summary-line"><span>Tạm tính</span><span>{totals ? money(totals.subTotal) : ''}</span></div>
          <div className="summary-line"><span>Phí giao hàng</span><span>{totals ? (totals.shippingFee ? money(totals.shippingFee) : 'Miễn phí') : ''}</span></div>
          <div className="summary-line"><span>Giảm giá</span><span>{totals ? (totals.discountAmount ? `-${money(totals.discountAmount)}` : '0đ') : ''}</span></div>
          <div className="summary-line summary-total"><span>Tổng cộng</span><span>{totals ? money(totals.total) : ''}</span></div>
          <button className="btn btn-block" style={{ marginTop: 14 }} disabled={busy || !cart}>
            {guest ? 'Đăng nhập để đặt hàng' : payment === 'VNPAY' ? 'Đặt hàng và thanh toán VNPay' : 'Đặt hàng'}
          </button>
          {guest && <p className="hint" style={{ textAlign: 'center' }}>Bạn sẽ đăng nhập (hoặc đăng ký) rồi quay lại đây, thông tin đã điền vẫn còn. Mã giảm giá chọn ở giỏ hàng sau khi đăng nhập.</p>}
        </div>
      </form>
    </main>
  );
}
