// Thanh toán: địa chỉ nhận hàng (chọn từ sổ địa chỉ như TikTok Shop), ngày giờ giao, thiệp, mã giảm giá, COD / chuyển khoản / VNPay.
// Chưa đăng nhập vẫn xem và điền được (giỏ tạm trong trình duyệt). Bấm Đặt hàng mới chuyển sang đăng nhập,
// thông tin đã điền được giữ lại; đăng nhập xong quay về đây, giỏ tạm đã chuyển vào tài khoản.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import DiscountBox from '../components/DiscountBox.jsx';
import { BankBox, TIME_SLOTS, VariantInfo, VnpayOption, localDate } from '../components/OrderBits.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { confirmDialog } from '../lib/dialog.js';
import { money } from '../lib/format.js';
import { cartDiscount, checkoutDraft, fetchGuestCart, guestCart } from '../lib/guestCart.js';
import { useCustomer, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';
import { validateForm, fieldError, viMessage, showFieldError } from '../lib/formMessage.js';
import { payWithVnpay } from '../lib/vnpay.js';

// Địa chỉ cũ lưu tách phường/tỉnh, địa chỉ mới chỉ có 1 dòng -> ghép những phần có dữ liệu
const fullAddress = (a) => [a.detail, a.ward, a.province].filter(Boolean).join(', ');

// Kiểm tra các ô trong một khung (không phải <form>) theo cùng thông báo tiếng Việt
function validateBox(box) {
  const bad = [...box.querySelectorAll('input, select, textarea')].find((el) => el.willValidate && !el.checkValidity());
  if (!bad) return true;
  const msg = viMessage(bad);
  showFieldError(bad, msg);
  toast(msg, 'err');
  bad.focus();
  return false;
}

// Một địa chỉ: tên, SĐT, địa chỉ, nhãn Mặc định
function AddressLines({ a }) {
  return (
    <>
      <div className="addr-name"><b>{a.receiverName}</b> <span className="addr-phone">{a.receiverPhone}</span></div>
      <div className="addr-text">{fullAddress(a)}</div>
      {a.isDefault && <span className="addr-default">Mặc định</span>}
    </>
  );
}

// Thêm / sửa một địa chỉ trong sổ địa chỉ (khung nằm trong form thanh toán nên không dùng <form> lồng nhau)
function AddressEditor({ address, onSaved, onCancel, onDeleted, first }) {
  const box = useRef(null);
  const [busy, setBusy] = useState(false);
  const [v, setV] = useState({
    receiverName: address?.receiverName || '',
    receiverPhone: address?.receiverPhone || '',
    detail: address ? fullAddress(address) : '',
    isDefault: address ? address.isDefault : first,
  });
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  useEffect(() => { box.current?.querySelector('input')?.focus(); }, []);

  const save = async () => {
    if (!validateBox(box.current)) return;
    setBusy(true);
    try {
      const body = { receiverName: v.receiverName.trim(), receiverPhone: v.receiverPhone.trim(), detail: v.detail.trim(), province: '', ward: '', isDefault: v.isDefault };
      const { data } = address
        ? await api(`/addresses/${address._id}`, { method: 'PUT', body })
        : await api('/addresses', { method: 'POST', body });
      toast(address ? 'Đã lưu địa chỉ' : 'Đã thêm địa chỉ');
      onSaved(data);
    } catch (e) { toast(e.message, 'err'); setBusy(false); }
  };
  const remove = async () => {
    const ok = await confirmDialog({ title: 'Xoá địa chỉ', message: `Xoá địa chỉ của ${address.receiverName}?`, okText: 'Xoá', cancelText: 'Giữ lại', danger: true });
    if (!ok) return;
    try { await api(`/addresses/${address._id}`, { method: 'DELETE' }); toast('Đã xoá địa chỉ'); onDeleted(address._id); }
    catch (e) { toast(e.message, 'err'); }
  };
  // Enter trong khung này là lưu địa chỉ, không gửi cả đơn hàng
  const onKey = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); save(); } };

  return (
    <div className="addr-editor" ref={box} onKeyDown={onKey}>
      <div className="addr-editor-title">{address ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}</div>
      <div className="row">
        <div className="field"><label htmlFor="ae-name">Tên người nhận *</label><input id="ae-name" required autoComplete="name" value={v.receiverName} onChange={set('receiverName')} /></div>
        <div className="field"><label htmlFor="ae-phone">Số điện thoại *</label><input id="ae-phone" type="tel" required pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" autoComplete="tel" value={v.receiverPhone} onChange={set('receiverPhone')} /></div>
      </div>
      <div className="field"><label htmlFor="ae-detail">Địa chỉ *</label><input id="ae-detail" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" value={v.detail} onChange={set('detail')} /></div>
      <label className="addr-check"><input type="checkbox" checked={v.isDefault} disabled={address?.isDefault} onChange={set('isDefault')} /> Đặt làm địa chỉ mặc định</label>
      <div className="addr-editor-actions">
        <button type="button" className="btn btn-sm" disabled={busy} onClick={save}>{busy ? 'Đang lưu...' : 'Lưu địa chỉ'}</button>
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>Huỷ</button>
        {address && <button type="button" className="link addr-delete" onClick={remove}>Xoá địa chỉ</button>}
      </div>
    </div>
  );
}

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
  const [selectedId, setSelectedId] = useState(''); // địa chỉ đang chọn trong sổ; 'new' = nhập địa chỉ mới bên dưới
  const [mode, setMode] = useState('view'); // view | list (chọn địa chỉ) | edit (thêm/sửa)
  const [editing, setEditing] = useState(null); // địa chỉ đang sửa, null = thêm mới
  const [receiver, setReceiver] = useState(d.receiver || { receiverName: '', receiverPhone: '', detail: '' });
  const [saveAddr, setSaveAddr] = useState(d.saveAddr ?? true);
  const [payment, setPayment] = useState(d.payment || 'COD');
  const [applied, setApplied] = useState(d.applied ?? cartDiscount.get());
  const [totals, setTotals] = useState(null);
  const [vouchers, setVouchers] = useState([]);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false); // chặn gửi hai lần liền trước khi nút kịp bị khoá
  const [savedAddr, setSavedAddr] = useState(null); // địa chỉ vừa lưu, để đặt lại khi lỗi không lưu trùng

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
          const same = typed && list.find((a) => fullAddress(a).toLowerCase() === typed.detail.trim().toLowerCase() && a.receiverPhone === typed.receiverPhone.trim());
          if (same) setSelectedId(same._id);
          else if (typed?.detail) setSelectedId('new'); // địa chỉ vừa nhập lúc chưa đăng nhập: giữ nguyên để lưu khi đặt
          else if (list.length) setSelectedId((list.find((a) => a.isDefault) || list[0])._id);
          else setReceiver((r) => ({ ...r, receiverName: r.receiverName || user.fullName || '', receiverPhone: r.receiverPhone || user.phone || '' }));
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

  const selected = addrs.find((a) => a._id === selectedId);
  const inline = guest || !selected; // nhập địa chỉ trực tiếp (chưa đăng nhập, sổ trống, hoặc chọn "địa chỉ mới")
  const reloadAddrs = async (selectId) => {
    const { data: list } = await api('/addresses');
    setAddrs(list);
    setSelectedId(selectId && list.some((a) => a._id === selectId) ? selectId : list.length ? (list.find((a) => a.isDefault) || list[0])._id : '');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    if (mode !== 'view') { toast(mode === 'edit' ? 'Lưu hoặc huỷ địa chỉ đang sửa trước khi đặt hàng' : 'Chọn một địa chỉ nhận hàng trước khi đặt hàng', 'err'); return; }
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const rec = inline
      ? { receiverName: receiver.receiverName.trim(), receiverPhone: receiver.receiverPhone.trim(), detail: receiver.detail.trim() }
      : { receiverName: selected.receiverName, receiverPhone: selected.receiverPhone, detail: fullAddress(selected) };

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
      if (inline && saveAddr && !savedAddr) {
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
          <h3>Địa chỉ nhận hàng</h3>

          {/* Đã chọn một địa chỉ trong sổ: hiện như thẻ, bấm Thay đổi để chọn địa chỉ khác */}
          {!guest && selected && mode === 'view' && (
            <div className="addr-card">
              <Icon name="mapPin" />
              <div className="addr-body"><AddressLines a={selected} /></div>
              <button type="button" className="link" onClick={() => setMode('list')}>Thay đổi</button>
            </div>
          )}

          {/* Sổ địa chỉ: chọn một địa chỉ, sửa, hoặc thêm địa chỉ mới */}
          {!guest && mode === 'list' && (
            <div className="addr-book">
              <button type="button" className="addr-add" onClick={() => { setEditing(null); setMode('edit'); }}>
                <span><Icon name="plus" /> Thêm địa chỉ</span><span aria-hidden="true">›</span>
              </button>
              <div role="radiogroup" aria-label="Địa chỉ của bạn">
                {addrs.map((a) => (
                  <div key={a._id} className={`addr-row ${a._id === selectedId ? 'on' : ''}`}>
                    <button type="button" role="radio" aria-checked={a._id === selectedId} className="addr-pick" onClick={() => { setSelectedId(a._id); setMode('view'); }}>
                      <span className="addr-radio" aria-hidden="true" />
                      <span className="addr-body"><AddressLines a={a} /></span>
                    </button>
                    <button type="button" className="link addr-edit" onClick={() => { setEditing(a); setMode('edit'); }} aria-label={`Chỉnh sửa địa chỉ của ${a.receiverName}`}>Chỉnh sửa</button>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={() => setMode('view')}>Đóng</button>
            </div>
          )}

          {!guest && mode === 'edit' && (
            <AddressEditor
              key={editing?._id || 'new'}
              address={editing}
              first={!addrs.length}
              onCancel={() => setMode(addrs.length ? 'list' : 'view')}
              onSaved={async (a) => { await reloadAddrs(a._id); setMode('view'); }}
              onDeleted={async () => { await reloadAddrs(selectedId); setMode('list'); }}
            />
          )}

          {/* Nhập địa chỉ trực tiếp: chưa đăng nhập, sổ địa chỉ trống, hoặc địa chỉ nhập lúc chưa đăng nhập */}
          {inline && mode === 'view' && (
            <>
              {!guest && addrs.length > 0 && (
                <p className="hint" style={{ marginTop: 0 }}>Địa chỉ bạn nhập trước khi đăng nhập. <button type="button" className="link" onClick={() => setMode('list')}>Chọn địa chỉ đã lưu</button></p>
              )}
              <div className="row">
                <div className="field"><label htmlFor="co-name">Tên người nhận *</label><input id="co-name" name="receiverName" required autoComplete="name" value={receiver.receiverName} onChange={set('receiverName')} /></div>
                <div className="field"><label htmlFor="co-phone">Số điện thoại *</label><input id="co-phone" name="receiverPhone" type="tel" required pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" autoComplete="tel" value={receiver.receiverPhone} onChange={set('receiverPhone')} /></div>
              </div>
              <div className="field">
                <label htmlFor="addrDetail">Địa chỉ giao hàng *</label>
                <input id="addrDetail" name="detail" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" value={receiver.detail} onChange={set('detail')} />
              </div>
              <label style={{ fontWeight: 400, margin: '-4px 0 14px' }}>
                <input type="checkbox" checked={saveAddr} onChange={(e) => setSaveAddr(e.target.checked)} style={{ width: 'auto' }} /> Lưu địa chỉ này vào tài khoản cho lần mua sau
              </label>
              {guest && <p className="hint" style={{ marginTop: -6 }}>Đã có tài khoản? Bấm Đặt hàng để đăng nhập, sổ địa chỉ của bạn sẽ hiện ra để chọn.</p>}
            </>
          )}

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
