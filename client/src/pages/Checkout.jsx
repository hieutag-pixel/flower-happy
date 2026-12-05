// Thanh toán: thông tin người nhận (tự điền từ sổ địa chỉ), ngày giờ giao, thiệp, mã giảm giá, COD / chuyển khoản / VNPay
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BankBox, TIME_SLOTS, VariantInfo, VnpayOption, localDate } from '../components/OrderBits.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { fmtDate, money } from '../lib/format.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';
import { validateForm, fieldError } from '../lib/formMessage.js';
import { payWithVnpay } from '../lib/vnpay.js';

// Địa chỉ cũ lưu tách phường/tỉnh, địa chỉ mới chỉ có 1 dòng -> ghép những phần có dữ liệu
const fullAddress = (a) => [a.detail, a.ward, a.province].filter(Boolean).join(', ');
const voucherText = (v) =>
  `${v.type === 'percentage' ? `Giảm ${v.value}%${v.maxDiscount ? `, tối đa ${money(v.maxDiscount)}` : ''}` : `Giảm ${money(v.value)}`} · Đơn từ ${money(v.minOrder)}`;

// Ví mã giảm giá của tài khoản: mã đủ điều kiện có nút "Dùng"; mã chưa đủ thì báo cần mua thêm bao nhiêu.
function Vouchers({ list, applied, onUse }) {
  const best = list.find((v) => v.eligible);
  const near = list.find((v) => !v.eligible && (!best || v.potential > best.amount));
  const rank = (v) => (v.code === applied ? 0 : v.eligible ? 1 : 2);
  const sorted = [...list].sort((a, b) => rank(a) - rank(b));
  const tip = !applied && best ? (
    <>Đơn của bạn dùng được mã <b>{best.code}</b>, giảm <b>{money(best.amount)}</b>. <button type="button" className="link" onClick={() => onUse(best.code)}>Dùng ngay</button></>
  ) : near ? (
    <>Mua thêm <b>{money(near.missing)}</b> để dùng mã <b>{near.code}</b> (giảm {money(near.potential)}). <Link to={PATHS.products}>Chọn thêm hoa</Link></>
  ) : null;
  return (
    <>
      <div className={tip ? 'voucher-tip' : 'voucher-tip hidden'} aria-live="polite">{tip}</div>
      <div className="vouchers">
        {list.length > 0 && (
          <>
            <div className="vouchers-title">Mã giảm giá của bạn ({list.length}){list.length > 1 && <span>Vuốt ngang để xem thêm</span>}</div>
            {/* Dải mã cuộn ngang: mã đang dùng đứng đầu, rồi tới mã dùng được, cuối cùng là mã chưa đủ điều kiện */}
            <div className="voucher-scroll" role="list">
              {sorted.map((v) => {
                const on = v.code === applied;
                return (
                  <div key={v.code} className={`voucher ${v.eligible ? '' : 'locked'} ${on ? 'on' : ''}`} role="listitem" title={v.description || undefined}>
                    <div className="voucher-info">
                      <div className="voucher-code"><b>{v.code}</b>{v.personal && <span className="variant custom">Riêng bạn</span>}</div>
                      <div className="voucher-desc">{voucherText(v)}</div>
                      {v.description && <div className="composition">{v.description}</div>}
                      <div className="composition">Còn {v.remaining} lượt · HSD {fmtDate(v.endDate)}</div>
                      {!v.eligible && <div className="composition need">Mua thêm {money(v.missing)}</div>}
                    </div>
                    {on
                      ? <button type="button" className="btn btn-outline btn-sm" onClick={() => onUse('')} aria-label={`Bỏ mã ${v.code}`}>Bỏ mã</button>
                      : <button type="button" className="btn btn-sm" disabled={!v.eligible} onClick={() => onUse(v.code)} aria-label={`Dùng mã ${v.code}`}>Dùng</button>}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default function Checkout() {
  useTitle('Thanh toán');
  const navigate = useNavigate();
  const { refreshCount } = useCart();
  const [cart, setCart] = useState(null);
  const [addrs, setAddrs] = useState([]);
  const [me, setMe] = useState(null);
  const [addrIndex, setAddrIndex] = useState(''); // '' = nhập địa chỉ mới
  const [receiver, setReceiver] = useState({ receiverName: '', receiverPhone: '', detail: '' });
  const [saveAddr, setSaveAddr] = useState(true);
  const [payment, setPayment] = useState('COD');
  const [codeInput, setCodeInput] = useState('');
  const [applied, setApplied] = useState('');
  const [totals, setTotals] = useState(null);
  const [vouchers, setVouchers] = useState([]);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false); // chặn gửi hai lần liền trước khi nút kịp bị khoá
  const [codeError, setCodeError] = useState('');
  const [savedAddr, setSavedAddr] = useState(null); // địa chỉ vừa lưu, để đặt lại khi lỗi không lưu trùng

  // Tính tiền với mã đang thử. Lỗi (mã sai) thì ném ra để applyCode trả ô nhập về mã cũ
  const refreshTotals = useCallback(async (code) => {
    const { data } = await api('/orders/preview', { method: 'POST', body: { discountCode: code } });
    setTotals(data);
    api('/discounts/my').then(({ data: list }) => setVouchers(list)).catch(() => { /* không tải được ví mã thì vẫn nhập tay được */ });
  }, []);

  const fill = (index, list = addrs, user = me) => {
    setAddrIndex(index);
    const a = index === '' ? null : list[index];
    setReceiver(a
      ? { receiverName: a.receiverName, receiverPhone: a.receiverPhone, detail: fullAddress(a) }
      : { receiverName: user?.fullName || '', receiverPhone: user?.phone || '', detail: '' });
  };

  useEffect(() => {
    let alive = true;
    Promise.all([api('/cart'), api('/addresses'), api('/auth/me')])
      .then(async ([{ data: c }, { data: list }, { data: user }]) => {
        if (!alive) return;
        if (!c.items.length) { navigate(PATHS.cart, { replace: true }); return; }
        setCart(c); setAddrs(list); setMe(user);
        // Tự điền địa chỉ: ưu tiên địa chỉ mặc định, không có thì lấy địa chỉ đầu tiên
        if (list.length) fill(Math.max(list.findIndex((a) => a.isDefault), 0), list, user);
        else fill('', list, user);
        await refreshTotals('');
      })
      .catch((e) => toast(e.message, 'err'));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nút "Áp dụng" cạnh ô nhập: ô trống mà chưa có mã nào thì nhắc nhập mã (trước đây báo nhầm "Đã bỏ mã");
  // ô trống khi đang có mã thì hiểu là bỏ mã; gõ lại đúng mã đang dùng thì chỉ báo lại
  const applyTyped = () => {
    const code = codeInput.trim().toUpperCase();
    if (!code && !applied) { setCodeError('Vui lòng nhập mã giảm giá'); document.getElementById('discountCode')?.focus(); return; }
    if (code && code === applied) { toast(`Mã ${code} đang được áp dụng`); return; }
    applyCode(code);
  };

  // Áp dụng / bỏ một mã giảm giá rồi tính lại tổng tiền
  const applyCode = async (code) => {
    try {
      await refreshTotals(code);
      setApplied(code);
      setCodeInput(code);
      setCodeError('');
      toast(code ? `Đã áp dụng mã ${code}` : 'Đã bỏ mã giảm giá');
    } catch (e) {
      // Mã lỗi: báo ngay dưới ô mã (giữ chữ khách vừa gõ để sửa), tổng tiền vẫn theo mã đang áp dụng
      setCodeError(code ? `${code}: ${e.message}` : e.message);
      document.getElementById('discountCode')?.focus();
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const detail = receiver.detail.trim(); // một ô địa chỉ duy nhất, không tách phường/xã, tỉnh/thành
    const body = {
      receiverName: receiver.receiverName,
      receiverPhone: receiver.receiverPhone,
      shippingAddress: detail,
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
        const saved = await api('/addresses', { method: 'POST', body: { receiverName: body.receiverName, receiverPhone: body.receiverPhone, detail } })
          .then((r) => r.data)
          .catch(() => null); // lưu địa chỉ lỗi thì vẫn cho đặt hàng
        setSavedAddr(saved);
      }
      const { data } = await api('/orders', { method: 'POST', body });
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
      if (field) fieldError(form, field, m);
      else if (/mã giảm giá|mã này/i.test(m)) { setCodeError(m); toast(m, 'err'); }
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
          <div className="field">
            {addrs.length > 0 && (
              <>
                <label htmlFor="co-addr">Chọn địa chỉ đã lưu</label>
                <select id="co-addr" value={addrIndex} onChange={(e) => fill(e.target.value === '' ? '' : Number(e.target.value))}>
                  {addrs.map((a, i) => <option key={a._id} value={i}>{a.receiverName} – {fullAddress(a)}{a.isDefault ? ' (mặc định)' : ''}</option>)}
                  <option value="">+ Nhập địa chỉ mới</option>
                </select>
              </>
            )}
          </div>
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
          <div className="row">
            <div className="field"><label htmlFor="deliveryDate">Ngày giao *</label><input type="date" id="deliveryDate" name="deliveryDate" required min={localDate(0)} defaultValue={localDate(1)} /></div>
            <div className="field">
              <label htmlFor="co-slot">Khung giờ giao</label>
              <select id="co-slot" name="deliveryTimeSlot">{TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}</select>
            </div>
          </div>
          <div className="field"><label htmlFor="co-card">Lời nhắn trên thiệp</label><textarea id="co-card" name="cardMessage" rows="2" maxLength={200} placeholder="Ví dụ: Chúc mừng sinh nhật em yêu!" /></div>
          <div className="field"><label htmlFor="co-note">Ghi chú cho cửa hàng</label><textarea id="co-note" name="note" rows="2" /></div>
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
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <input id="discountCode" placeholder="Mã giảm giá" aria-label="Mã giảm giá" autoComplete="off" spellCheck={false} style={{ textTransform: 'uppercase' }}
              value={codeInput} aria-invalid={codeError ? 'true' : undefined} aria-describedby={codeError ? 'discountCode-err' : undefined}
              onChange={(e) => { setCodeInput(e.target.value); setCodeError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyTyped(); } }} />
            <button type="button" id="applyCode" className="btn btn-outline btn-sm" onClick={applyTyped}>Áp dụng</button>
          </div>
          {codeError && <p id="discountCode-err" className="field-msg err" role="alert">{codeError}</p>}
          <Vouchers list={vouchers} applied={applied} onUse={applyCode} />
          <div className="summary-line"><span>Tạm tính</span><span>{totals ? money(totals.subTotal) : ''}</span></div>
          <div className="summary-line"><span>Phí giao hàng</span><span>{totals ? (totals.shippingFee ? money(totals.shippingFee) : 'Miễn phí') : ''}</span></div>
          <div className="summary-line"><span>Giảm giá</span><span>{totals ? (totals.discountAmount ? `-${money(totals.discountAmount)}` : '0đ') : ''}</span></div>
          <div className="summary-line summary-total"><span>Tổng cộng</span><span>{totals ? money(totals.total) : ''}</span></div>
          <button className="btn btn-block" style={{ marginTop: 14 }} disabled={busy}>{payment === 'VNPAY' ? 'Đặt hàng và thanh toán VNPay' : 'Đặt hàng'}</button>
        </div>
      </form>
    </main>
  );
}
