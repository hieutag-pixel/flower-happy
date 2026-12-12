// Thanh toán: thông tin người nhận (tự điền từ sổ địa chỉ), ngày giờ giao, thiệp, mã giảm giá, COD / chuyển khoản / VNPay.
// Chưa đăng nhập vẫn xem và điền được (giỏ tạm trong trình duyệt). Bấm Đặt hàng mới chuyển sang đăng nhập,
// thông tin đã điền được giữ lại; đăng nhập xong quay về đây, giỏ tạm đã chuyển vào tài khoản.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DiscountBox from '../components/DiscountBox.jsx';
import { BankBox, TIME_SLOTS, VariantInfo, VnpayOption, localDate } from '../components/OrderBits.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { cartDiscount, checkoutDraft, fetchGuestCart, guestCart } from '../lib/guestCart.js';
import { useCustomer, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';
import { validateForm, fieldError } from '../lib/formMessage.js';
import { payWithVnpay } from '../lib/vnpay.js';

// Địa chỉ cũ lưu tách phường/tỉnh, địa chỉ mới chỉ có 1 dòng -> ghép những phần có dữ liệu
const fullAddress = (a) => [a.detail, a.ward, a.province].filter(Boolean).join(', ');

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
  const [addrs, setAddrs] = useState([]);
  const [addrIndex, setAddrIndex] = useState(''); // '' = nhập địa chỉ mới
  const [receiver, setReceiver] = useState(d.receiver || { receiverName: '', receiverPhone: '', detail: '' });
  const [saveAddr, setSaveAddr] = useState(d.saveAddr ?? true);
  const [payment, setPayment] = useState(d.payment || 'COD');
  const [applied, setApplied] = useState(d.applied ?? cartDiscount.get());
  const [totals, setTotals] = useState(null);
  const [vouchers, setVouchers] = useState([]);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false); // chặn gửi hai lần liền trước khi nút kịp bị khoá
  const [savedAddr, setSavedAddr] = useState(null); // địa chỉ vừa lưu, để đặt lại khi lỗi không lưu trùng

  const fill = (index, list, user) => {
    setAddrIndex(index);
    const a = index === '' ? null : list[index];
    setReceiver(a
      ? { receiverName: a.receiverName, receiverPhone: a.receiverPhone, detail: fullAddress(a) }
      : { receiverName: user?.fullName || '', receiverPhone: user?.phone || '', detail: '' });
  };

  // Tính tiền với mã đang thử. Lỗi (mã sai) thì ném ra để ô mã báo lỗi và giữ mã cũ
  const refreshTotals = useCallback(async (code) => {
    const body = { discountCode: code };
    if (!token) body.items = guestCart.read();
    const { data } = await api('/orders/preview', { method: 'POST', body });
    setTotals(data);
    if (token) api('/discounts/my').then(({ data: list }) => setVouchers(list)).catch(() => { /* không tải được ví mã thì vẫn nhập tay được */ });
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
          const [{ data: c }, { data: list }, { data: user }] = await Promise.all([api('/cart'), api('/addresses'), api('/auth/me')]);
          if (!alive) return;
          if (!c.items.length) { navigate(PATHS.cart, { replace: true }); return; }
          setCart(c); setAddrs(list);
          const typed = draft.current?.receiver;
          const same = typed ? list.findIndex((a) => fullAddress(a).toLowerCase() === typed.detail.trim().toLowerCase() && a.receiverPhone === typed.receiverPhone.trim()) : -1;
          if (same >= 0) fill(same, list, user);
          else if (typed?.detail) setAddrIndex(''); // địa chỉ vừa nhập lúc chưa đăng nhập: giữ nguyên để lưu khi đặt
          else if (list.length) fill(Math.max(list.findIndex((a) => a.isDefault), 0), list, user); // ưu tiên địa chỉ mặc định
          else fill('', list, user);
        }
        try { await refreshTotals(applied); } catch (e) {
          // Mã mang từ giỏ hàng không còn dùng được: bỏ mã, vẫn tính tiền
          if (applied) toast(`Đã bỏ mã ${applied}: ${e.message}`, 'err');
          setApplied(''); cartDiscount.set('');
          await refreshTotals('');
        }
      } catch (e) { toast(e.message, 'err'); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, merging]);

  const applyCode = async (code) => {
    await refreshTotals(code);
    setApplied(code);
    cartDiscount.set(code);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const rec = { receiverName: receiver.receiverName.trim(), receiverPhone: receiver.receiverPhone.trim(), detail: receiver.detail.trim() }; // một ô địa chỉ duy nhất

    // Chưa đăng nhập: giữ lại thông tin đã điền rồi chuyển sang đăng nhập, đăng nhập xong quay lại trang này
    if (guest) {
      checkoutDraft.save({ receiver: rec, deliveryDate: f.deliveryDate, deliveryTimeSlot: f.deliveryTimeSlot, cardMessage: f.cardMessage, note: f.note, payment, applied, saveAddr });
      toast('Vui lòng đăng nhập để đặt hàng. Thông tin bạn vừa điền được giữ lại.');
      navigate(`${PATHS.login}?next=${encodeURIComponent(PATHS.checkout)}`);
      return;
    }

    const body = {
      receiverName: rec.receiverName,
      receiverPhone: rec.receiverPhone,
      shippingAddress: rec.detail,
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
      // Địa chỉ mới -> lưu vào sổ địa chỉ (địa chỉ đầu tiên tự thành mặc định), lần sau tự điền
      if (addrIndex === '' && saveAddr && !savedAddr) {
        const saved = await api('/addresses', { method: 'POST', body: { receiverName: rec.receiverName, receiverPhone: rec.receiverPhone, detail: rec.detail } })
          .then((r) => r.data)
          .catch(() => null); // lưu địa chỉ lỗi thì vẫn cho đặt hàng
        setSavedAddr(saved);
      }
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
      const field = /điện thoại/i.test(m) ? 'receiverPhone' : /ngày giao/i.test(m) ? 'deliveryDate' : /khung giờ/i.test(m) ? 'deliveryTimeSlot' : /người nhận|địa chỉ/i.test(m) ? 'detail' : null;
      if (field && form.elements.namedItem(field)) fieldError(form, field, m);
      else toast(m, 'err');
      submitting.current = false;
      setBusy(false);
    }
  };

  const set = (k) => (e) => setReceiver((r) => ({ ...r, [k]: e.target.value }));

  return (
    <main className="container">
      <h1 className="page-title">Thanh toán</h1>
      <form noValidate className="two-col" onSubmit={onSubmit}>
        <div className="panel">
          <h3>Thông tin người nhận</h3>
          {!guest && addrs.length > 0 && (
            <div className="field">
              <label htmlFor="co-addr">Chọn địa chỉ đã lưu</label>
              <select id="co-addr" value={addrIndex} onChange={(e) => fill(e.target.value === '' ? '' : Number(e.target.value), addrs)}>
                {addrs.map((a, i) => <option key={a._id} value={i}>{a.receiverName} – {fullAddress(a)}{a.isDefault ? ' (mặc định)' : ''}</option>)}
                <option value="">+ Nhập địa chỉ mới</option>
              </select>
            </div>
          )}
          <div className="row">
            <div className="field"><label htmlFor="co-name">Tên người nhận *</label><input id="co-name" name="receiverName" required autoComplete="name" value={receiver.receiverName} onChange={set('receiverName')} /></div>
            <div className="field"><label htmlFor="co-phone">Số điện thoại *</label><input id="co-phone" name="receiverPhone" type="tel" required pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" autoComplete="tel" value={receiver.receiverPhone} onChange={set('receiverPhone')} /></div>
          </div>
          <div className="field">
            <label htmlFor="addrDetail">Địa chỉ giao hàng *</label>
            <input id="addrDetail" name="detail" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" value={receiver.detail} onChange={set('detail')} />
          </div>
          {/* chỉ hỏi lưu khi nhập địa chỉ mới */}
          <label className={addrIndex === '' ? '' : 'hidden'} style={{ fontWeight: 400, margin: '-4px 0 14px' }}>
            <input type="checkbox" checked={saveAddr} onChange={(e) => setSaveAddr(e.target.checked)} style={{ width: 'auto' }} /> Lưu địa chỉ này vào tài khoản cho lần mua sau
          </label>
          {guest && <p className="hint" style={{ marginTop: -6 }}>Đã có tài khoản? Bấm Đặt hàng để đăng nhập, địa chỉ đã lưu của bạn sẽ hiện ra để chọn.</p>}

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
          <DiscountBox applied={applied} onApply={applyCode} vouchers={vouchers} />
          <div className="summary-line"><span>Tạm tính</span><span>{totals ? money(totals.subTotal) : ''}</span></div>
          <div className="summary-line"><span>Phí giao hàng</span><span>{totals ? (totals.shippingFee ? money(totals.shippingFee) : 'Miễn phí') : ''}</span></div>
          <div className="summary-line"><span>Giảm giá</span><span>{totals ? (totals.discountAmount ? `-${money(totals.discountAmount)}` : '0đ') : ''}</span></div>
          <div className="summary-line summary-total"><span>Tổng cộng</span><span>{totals ? money(totals.total) : ''}</span></div>
          <button className="btn btn-block" style={{ marginTop: 14 }} disabled={busy || !cart}>
            {guest ? 'Đăng nhập để đặt hàng' : payment === 'VNPAY' ? 'Đặt hàng và thanh toán VNPay' : 'Đặt hàng'}
          </button>
          {guest && <p className="hint" style={{ textAlign: 'center' }}>Bạn sẽ đăng nhập (hoặc đăng ký) rồi quay lại đây, thông tin đã điền vẫn còn.</p>}
        </div>
      </form>
    </main>
  );
}
