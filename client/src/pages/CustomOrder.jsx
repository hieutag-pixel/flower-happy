// Trang "Đặt hoa theo yêu cầu": khách chọn kiểu dáng + loại hoa + số cành, giá hiện ngay.
// Giá ở đây chỉ để xem trước; server tính lại từ database khi gửi đơn (POST /api/custom-orders).
// Màu của bó hoa chính là màu các loại hoa khách chọn (màu lấy từ bảng Màu sắc trong database),
// nên không có bước chọn tông màu riêng.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import GuestNotice from '../components/GuestNotice.jsx';
import Icon from '../components/Icon.jsx';
import { BankBox, TIME_SLOTS, VnpayOption } from '../components/OrderBits.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useCustomer, useGoLogin, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { viMessage, showFieldError, fieldError } from '../lib/formMessage.js';
import { PATHS } from '../paths.js';
import { payWithVnpay } from '../lib/vnpay.js';

// Khách chưa đăng nhập vẫn chọn thử để xem giá. Bấm gửi / Đăng nhập thì lưu lựa chọn tạm vào trình duyệt,
// đăng nhập xong quay lại trang này thì điền lại lựa chọn cũ.
const DRAFT_KEY = 'fh_custom_draft';

const isLight = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 225;
};

// Ô vuông một loại hoa trong lưới 4 cột: ảnh, tên, số cành còn, nút chỉnh số cành.
// Rê chuột (hoặc bấm vào ảnh trên điện thoại) để xem chi tiết: màu, giá mỗi cành, tồn kho, số đang chọn.
function FlowerTile({ f, value, max, colorDot, onSet }) {
  const [text, setText] = useState(String(value));
  const [open, setOpen] = useState(false);
  useEffect(() => setText(String(value)), [value]);
  const commit = () => { if (Number(text) !== value || text.trim() === '') onSet(text); };
  const left = f.stemStock || 0;
  const out = left <= 0;
  const atMax = value >= max;
  const tipId = `ft-tip-${f._id}`;
  return (
    <div className={`flower-tile${value > 0 ? ' on' : ''}${out ? ' out' : ''}${open ? ' open' : ''}`} onMouseLeave={() => setOpen(false)}>
      <button type="button" className="flower-pic" aria-expanded={open} aria-controls={tipId} aria-label={`Xem chi tiết ${f.name}`} onClick={() => setOpen((o) => !o)}>
        {f.image ? <img src={f.image} alt="" loading="lazy" /> : <span className="flower-pic-empty"><Icon name="flower" /></span>}
        {value > 0 && <span className="flower-count" aria-hidden="true">{value}</span>}
      </button>
      <div className="flower-tip" id={tipId} role="tooltip">
        <span className="sr-only">{f.name}: </span>
        {f.color && <div>{colorDot(f.color)}{f.color}</div>}
        <div>{money(f.pricePerStem)}/cành</div>
        <div>Kho: {out ? 'hết hàng' : `${left} cành`}</div>
        <div>Tối đa: {max} cành</div>
        {value > 0 && <div>Chọn: {money(value * f.pricePerStem)}</div>}
      </div>
      <div className="flower-meta">
        <b className="flower-name">{f.name}</b>
        <div className={`stem-left${out || atMax ? ' warn' : ''}`}>{out ? 'Hết hàng' : atMax && value > 0 ? `Tối đa ${max} cành` : `Còn ${left} cành`}</div>
      </div>
      <div className="stem-ctrl">
        <button type="button" className="dec" aria-label={`Bớt 1 cành ${f.name}`} disabled={value <= 0} onClick={() => onSet(value - 1)}>−</button>
        <input
          type="number" min="0" max={max} step="1" value={text} aria-label={`Số cành ${f.name}`} disabled={out}
          onChange={(e) => setText(e.target.value)} onBlur={commit}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } }}
        />
        <button type="button" className="inc" aria-label={`Thêm 1 cành ${f.name}`} disabled={atMax} title={out ? 'Loại hoa này đã hết hàng' : atMax ? 'Đã đạt số cành tối đa' : ''} onClick={() => onSet(value + 1)}>+</button>
      </div>
    </div>
  );
}

// Dải kiểu dáng lướt ngang: hiện 4 thẻ một lần (điện thoại 2 thẻ), nút ‹ › để qua lại
function StyleCarousel({ children, count }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);
  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [update, count]);
  // Mỗi lần bấm lướt đúng 1 thẻ
  const go = (dir) => {
    const el = ref.current;
    const card = el?.querySelector('.style-card');
    if (!card) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * (card.getBoundingClientRect().width + 12), behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <div className="style-carousel">
      <button type="button" className="carousel-btn prev" aria-label="Kiểu dáng trước" disabled={edge.start} onClick={() => go(-1)}>‹</button>
      <div className="style-scroll" ref={ref} onScroll={update}>{children}</div>
      <button type="button" className="carousel-btn next" aria-label="Kiểu dáng tiếp theo" disabled={edge.end} onClick={() => go(1)}>›</button>
    </div>
  );
}

// Thanh tiến trình kiểu Shopee: khách thấy mình đang ở bước nào. Bấm một bước để cuộn tới phần đó.
const STEPS = [
  { key: 'style', label: 'Chọn kiểu dáng', icon: 'gift' },
  { key: 'flowers', label: 'Chọn loại hoa', icon: 'flower' },
  { key: 'note', label: 'Mô tả thêm', icon: 'fileText' },
  { key: 'delivery', label: 'Thông tin giao hàng', icon: 'truck' },
  { key: 'send', label: 'Gửi đơn', icon: 'check' },
];
// Thanh bước dính ngay dưới thanh menu khi cuộn xuống (thu gọn lại) để khách luôn thấy mình đang ở bước nào.
function StepTracker({ done, onGo }) {
  const current = STEPS.findIndex((st) => !done[st.key]);
  const cur = current < 0 ? STEPS.length - 1 : current;
  const sentinel = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    // Chiều cao thanh menu (đổi theo cỡ màn hình) -> biến CSS để thanh bước dính đúng chỗ
    const header = document.querySelector('.header');
    const root = document.documentElement;
    const measure = () => root.style.setProperty('--header-h', `${Math.round(header?.getBoundingClientRect().height || 0)}px`);
    measure();
    window.addEventListener('resize', measure);
    // Mốc 1px ngay trên thanh bước: mốc khuất dưới thanh menu nghĩa là thanh bước đang dính
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < window.innerHeight / 2),
      { rootMargin: `-${(header?.getBoundingClientRect().height || 0) + 1}px 0px 0px 0px` });
    if (sentinel.current) io.observe(sentinel.current);
    return () => { window.removeEventListener('resize', measure); io.disconnect(); root.style.removeProperty('--header-h'); };
  }, []);
  return (
    <>
    <div ref={sentinel} className="step-sentinel" aria-hidden="true" />
    <nav className={`step-track${stuck ? ' stuck' : ''}`} aria-label="Các bước đặt hoa">
      <ol>
        {STEPS.map((st, i) => {
          const state = done[st.key] ? 'done' : i === cur ? 'current' : 'todo';
          return (
            <li key={st.key} className={`step-item ${state}`}>
              <button type="button" onClick={() => onGo(st.key)} aria-current={state === 'current' ? 'step' : undefined}>
                <span className="step-dot"><Icon name={state === 'done' ? 'check' : st.icon} /></span>
                <span className="step-label">{st.label}</span>
                <span className="sr-only">{state === 'done' ? ' (đã xong)' : state === 'current' ? ' (đang làm)' : ''}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="step-now" aria-live="polite">Bạn đang ở bước {cur + 1}/{STEPS.length}: <b>{STEPS[cur].label}</b></p>
    </nav>
    </>
  );
}

// Số cành tối đa được chọn cho một loại hoa: không quá số còn trong kho và giới hạn mỗi loại của cửa hàng
const maxFor = (f, limits) => Math.max(Math.min(f.stemStock || 0, limits.maxStemsPerType), 0);

export default function CustomOrder() {
  useTitle('Đặt hoa theo yêu cầu');
  const navigate = useNavigate();
  const goLogin = useGoLogin();
  const { token } = useCustomer();
  const [opts, setOpts] = useState(null); // { styles, flowers, colors, shipping, limits, minDeliveryDate }
  const [error, setError] = useState('');
  const [style, setStyle] = useState('');
  const [stems, setStems] = useState({}); // { flowerTypeId: số cành }
  const [note, setNote] = useState('');
  const [cardMessage, setCardMessage] = useState('');
  const [receiver, setReceiver] = useState({ receiverName: '', receiverPhone: '', shippingAddress: '' });
  const [payment, setPayment] = useState('COD');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false); // chặn gửi hai lần liền trước khi nút kịp bị khoá
  const formRef = useRef(null);
  const stylesRef = useRef(null);
  const flowersRef = useRef(null);
  const noteRef = useRef(null);
  const deliveryRef = useRef(null);
  const summaryRef = useRef(null);
  const [noteSeen, setNoteSeen] = useState(false); // bước Mô tả không bắt buộc: xong khi khách đã xem/qua bước này
  const [deliveryDate, setDeliveryDate] = useState('');

  useEffect(() => {
    let alive = true;
    api('/custom-orders/options').then(({ data }) => alive && setOpts(data)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, []);

  // Điền sẵn người nhận + địa chỉ mặc định khi đã đăng nhập
  useEffect(() => {
    if (!token) return;
    let alive = true;
    Promise.all([api('/auth/me'), api('/addresses')])
      .then(([{ data: me }, { data: addrs }]) => {
        if (!alive) return;
        const a = addrs.find((x) => x.isDefault) || addrs[0];
        setReceiver({
          receiverName: a ? a.receiverName : me.fullName || '',
          receiverPhone: a ? a.receiverPhone : me.phone || '',
          shippingAddress: a ? [a.detail, a.ward, a.province].filter(Boolean).join(', ') : '',
        });
      })
      .catch(() => { /* bỏ qua, khách tự nhập */ });
    return () => { alive = false; };
  }, [token]);

  // Đã đăng nhập và có lựa chọn lưu tạm: điền lại (bỏ qua kiểu dáng / loại hoa không còn, giữ giới hạn)
  useEffect(() => {
    if (!opts || !token) return;
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem(DRAFT_KEY)); } catch { d = null; }
    sessionStorage.removeItem(DRAFT_KEY);
    if (!d) return;
    if (opts.styles.some((s) => s._id === d.style)) setStyle(d.style);
    const next = {};
    let total = 0;
    Object.entries(d.stems || {}).forEach(([id, n]) => {
      const fl = opts.flowers.find((f) => f._id === id);
      const v = fl ? Math.min(Math.max(Math.floor(Number(n)) || 0, 0), maxFor(fl, opts.limits), opts.limits.maxStemsTotal - total) : 0;
      if (v > 0 && Object.keys(next).length < opts.limits.maxTypes) { next[id] = v; total += v; }
    });
    setStems(next);
    setNote(d.note || '');
    setCardMessage(d.cardMessage || '');
    toast('Đã điền lại lựa chọn trước khi đăng nhập');
  }, [opts, token]);

  const colorHex = (name) => (opts?.colors.find((c) => c.name === name) || {}).hex || '#c9b8a8';
  const colorDot = (name) => <span className={isLight(colorHex(name)) ? 'color-dot light' : 'color-dot'} style={{ background: colorHex(name) }} aria-hidden="true" />;

  const calc = useMemo(() => {
    if (!opts) return null;
    const st = opts.styles.find((s) => s._id === style);
    const lines = opts.flowers.filter((f) => stems[f._id] > 0).map((f) => ({ ...f, stems: stems[f._id], line: stems[f._id] * f.pricePerStem }));
    const flowerTotal = lines.reduce((s, l) => s + l.line, 0);
    const stylePrice = st ? st.basePrice : 0;
    const subTotal = stylePrice + flowerTotal;
    // Chưa chọn kiểu dáng hay loại hoa nào thì chưa tính phí giao (tránh hiện tổng 30.000đ cho đơn trống)
    const ship = !subTotal || subTotal >= opts.shipping.freeFrom ? 0 : opts.shipping.fee;
    // Các màu đang có trong đơn, màu nhiều cành nhất đứng đầu
    const colorStems = {};
    lines.forEach((l) => { if (l.color) colorStems[l.color] = (colorStems[l.color] || 0) + l.stems; });
    const colors = Object.keys(colorStems).sort((a, b) => colorStems[b] - colorStems[a]);
    return { style: st, lines, flowerTotal, stylePrice, subTotal, ship, total: subTotal + ship, stems: lines.reduce((s, l) => s + l.stems, 0), colors };
  }, [opts, style, stems]);

  const deliveryOk = Boolean(receiver.receiverName.trim() && /^0\d{9}$/.test(receiver.receiverPhone.trim()) && receiver.shippingAddress.trim() && (deliveryDate || opts?.minDeliveryDate));
  const stepDone = {
    style: Boolean(calc?.style),
    flowers: Boolean(calc?.lines.length),
    note: Boolean(calc?.style && calc?.lines.length && (note.trim() || noteSeen)),
    delivery: false,
    send: false,
  };
  stepDone.delivery = stepDone.note && deliveryOk;
  const goStep = (key) => {
    const target = { style: stylesRef, flowers: flowersRef, note: noteRef, delivery: deliveryRef, send: summaryRef }[key]?.current;
    if (key !== 'style' && key !== 'flowers') setNoteSeen(true);
    target?.closest('section, aside')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };

  // Đặt số cành mới, chặn vượt số còn trong kho, giới hạn số loại hoa và tổng số cành
  const setFlower = (id, raw) => {
    const { maxTypes, maxStemsTotal } = opts.limits;
    const fl = opts.flowers.find((f) => f._id === id);
    const cap = maxFor(fl, opts.limits);
    let n = Math.max(Math.floor(Number(raw)) || 0, 0);
    if (n > cap) {
      toast(cap ? `"${fl.name}" chỉ chọn được tối đa ${cap} cành${cap === fl.stemStock ? ' (số còn trong kho)' : ''}` : `"${fl.name}" đã hết hàng`, 'err');
      n = cap;
    }
    const cur = stems[id] || 0;
    if (n > 0 && !cur && calc.lines.length >= maxTypes) { toast(`Chọn tối đa ${maxTypes} loại hoa`, 'err'); n = 0; }
    const others = calc.stems - cur;
    if (others + n > maxStemsTotal) { toast(`Một đơn tối đa ${maxStemsTotal} cành`, 'err'); n = Math.max(maxStemsTotal - others, 0); }
    setStems((s) => ({ ...s, [id]: n }));
  };

  const saveDraft = () => {
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ style, stems, note, cardMessage })); } catch { /* trình duyệt chặn lưu */ }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    if (!token) { saveDraft(); goLogin(); return; }
    const c = calc;
    if (!c.style) { toast('Vui lòng chọn kiểu dáng', 'err'); stylesRef.current?.scrollIntoView({ block: 'center' }); return; }
    if (!c.lines.length) { toast('Vui lòng chọn ít nhất một loại hoa', 'err'); flowersRef.current?.scrollIntoView({ block: 'center' }); return; }
    const form = formRef.current;
    const bad = [...form.querySelectorAll('[required]')].find((i) => !i.checkValidity());
    if (bad) { const msg = viMessage(bad); showFieldError(bad, msg); toast(msg, 'err'); bad.focus(); return; }
    const f = new FormData(form);
    const body = {
      style,
      flowers: c.lines.map((l) => ({ flowerType: l._id, stems: l.stems })),
      note,
      receiverName: receiver.receiverName.trim(),
      receiverPhone: receiver.receiverPhone.trim(),
      shippingAddress: receiver.shippingAddress.trim(),
      deliveryDate: f.get('deliveryDate'),
      deliveryTimeSlot: f.get('deliveryTimeSlot'),
      cardMessage,
      paymentMethod: payment,
    };
    submitting.current = true;
    setBusy(true);
    try {
      const { data } = await api('/custom-orders', { method: 'POST', body });
      if (payment === 'VNPAY') {
        toast('Đã tạo đơn, đang chuyển sang VNPay...');
        try { await payWithVnpay('custom', data._id); return; } catch (err) { toast(err.message, 'err'); }
      } else toast('Đã gửi đơn. Cửa hàng sẽ gọi xác nhận sớm');
      setTimeout(() => navigate(`${PATHS.orders}?type=custom&new=${encodeURIComponent(data.code)}`), 900);
    } catch (err) {
      const m = err.message;
      const field = /điện thoại/i.test(m) ? 'receiverPhone' : /ngày giao/i.test(m) ? 'deliveryDate' : /khung giờ/i.test(m) ? 'deliveryTimeSlot' : /người nhận/i.test(m) ? 'receiverName' : null;
      if (field && form.elements.namedItem(field)) fieldError(form, field, m);
      else toast(m, 'err');
      submitting.current = false;
      setBusy(false);
    }
  };

  const setR = (k) => (e) => setReceiver((r) => ({ ...r, [k]: e.target.value }));
  const c = calc;

  return (
    <main className="container">
      <h1 className="page-title">Đặt hoa theo yêu cầu</h1>
      <p className="muted page-sub">Tự chọn kiểu dáng, loại hoa và số cành. Giá hiện ngay khi bạn chọn, cửa hàng gọi xác nhận rồi mới cắm hoa.</p>
      {!token && opts && (
        <GuestNotice text="Bạn đang xem với tư cách khách: chọn thử kiểu dáng, loại hoa để xem giá. Muốn gửi đơn thì cần đăng nhập." onLogin={saveDraft} />
      )}

      {opts && <StepTracker done={stepDone} onGo={goStep} />}

      <form ref={formRef} className="two-col" noValidate onSubmit={onSubmit}>
        <div className="custom-steps">
          <section className="panel">
            <h3><span className="step-no">1</span>Kiểu dáng</h3>
            <div role="radiogroup" aria-label="Kiểu dáng" ref={stylesRef}>
              {error ? <div className="empty">{error}</div>
                : !opts ? <p className="muted">Đang tải…</p>
                : !opts.styles.length ? <p className="muted">Cửa hàng chưa có kiểu dáng nào.</p>
                : <StyleCarousel count={opts.styles.length}>{opts.styles.map((s) => (
                  <label key={s._id} className={style === s._id ? 'style-card on' : 'style-card'}>
                    <input type="radio" name="style" value={s._id} checked={style === s._id} onChange={() => setStyle(s._id)} />
                    {s.image ? <img className="style-img" src={s.image} alt={`Minh hoạ kiểu ${s.name}`} loading="lazy" /> : <span className="style-img empty"><Icon name="flower" /></span>}
                    <b>{s.name}</b>
                    <span className="muted">{s.description || ''}</span>
                    <span className="price">{s.basePrice ? `+${money(s.basePrice)}` : 'Không tính phí'}</span>
                  </label>
                ))}</StyleCarousel>}
            </div>
          </section>

          <section className="panel">
            <h3><span className="step-no">2</span>Loại hoa và số cành</h3>
            <p className="hint" style={{ margin: '-4px 0 10px' }}>
              {opts && `Chọn tối đa ${opts.limits.maxTypes} loại, tổng không quá ${opts.limits.maxStemsTotal} cành.${c.stems ? ` Đang chọn ${c.lines.length} loại, ${c.stems} cành.` : ''}`}
            </p>
            <div className="flower-grid" ref={flowersRef}>
              {opts && (opts.flowers.length
                ? opts.flowers.map((f) => (
                  <FlowerTile key={f._id} f={f} value={stems[f._id] || 0} max={maxFor(f, opts.limits)} colorDot={colorDot} onSet={(v) => setFlower(f._id, v)} />
                ))
                : <p className="muted">Cửa hàng chưa có loại hoa nào.</p>)}
            </div>
          </section>

          <section className="panel" ref={noteRef} onFocusCapture={() => setNoteSeen(true)}>
            <h3><span className="step-no">3</span>Mô tả thêm</h3>
            <div className="field">
              <label htmlFor="note">Bạn muốn bó hoa trông thế nào? (không bắt buộc)</label>
              <textarea id="note" name="note" rows="3" maxLength={500} placeholder="Ví dụ: giấy gói màu kem, thêm nơ lụa, phong cách nhẹ nhàng" value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          </section>

          <section className="panel" ref={deliveryRef} onFocusCapture={() => setNoteSeen(true)}>
            <h3><span className="step-no">4</span>Giao hàng</h3>
            <div className="row">
              <div className="field"><label htmlFor="receiverName">Tên người nhận *</label><input id="receiverName" name="receiverName" required autoComplete="name" value={receiver.receiverName} onChange={setR('receiverName')} /></div>
              <div className="field"><label htmlFor="receiverPhone">Số điện thoại *</label><input id="receiverPhone" name="receiverPhone" type="tel" required pattern="0[0-9]{9}" inputMode="tel" autoComplete="tel" title="10 số, bắt đầu bằng 0" value={receiver.receiverPhone} onChange={setR('receiverPhone')} /></div>
            </div>
            <div className="field">
              <label htmlFor="shippingAddress">Địa chỉ giao hàng *</label>
              <input id="shippingAddress" name="shippingAddress" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" value={receiver.shippingAddress} onChange={setR('shippingAddress')} />
            </div>
            <div className="row">
              <div className="field">
                <label htmlFor="deliveryDate">Ngày giao *</label>
                {/* key: đặt lại ngày sớm nhất khi tải xong tuỳ chọn từ server */}
                <input type="date" id="deliveryDate" name="deliveryDate" required key={opts?.minDeliveryDate || 'x'} min={opts?.minDeliveryDate} defaultValue={opts?.minDeliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} />
                <div className="hint">Đơn làm riêng nên giao sớm nhất từ ngày mai.</div>
              </div>
              <div className="field">
                <label htmlFor="deliveryTimeSlot">Khung giờ giao</label>
                <select id="deliveryTimeSlot" name="deliveryTimeSlot">{TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}</select>
              </div>
            </div>
            <div className="field"><label htmlFor="cardMessage">Lời nhắn trên thiệp</label><textarea id="cardMessage" name="cardMessage" rows="2" maxLength={200} placeholder="Ví dụ: Chúc mừng sinh nhật em yêu!" value={cardMessage} onChange={(e) => setCardMessage(e.target.value)} /></div>
            <label style={{ fontWeight: 400 }}><input type="radio" name="paymentMethod" value="COD" checked={payment === 'COD'} onChange={() => setPayment('COD')} style={{ width: 'auto' }} /> Thanh toán khi nhận hàng (COD)</label>
            <label style={{ fontWeight: 400 }}><input type="radio" name="paymentMethod" value="BANKING" checked={payment === 'BANKING'} onChange={() => setPayment('BANKING')} style={{ width: 'auto' }} /> Chuyển khoản ngân hàng</label>
            <VnpayOption checked={payment === 'VNPAY'} onChange={() => setPayment('VNPAY')} />
            {payment === 'BANKING' && <BankBox content="Mã đơn YC-... (hiện ở trang Đơn hàng của tôi sau khi đặt)" />}
          </section>
        </div>

        <aside className="panel custom-summary" aria-live="polite" ref={summaryRef}>
          <h3>Đơn của bạn</h3>
          <div id="summary">
            {c && (
              <>
                <div className="summary-line"><span>Kiểu dáng</span><span>{c.style ? c.style.name : <span className="muted">Chưa chọn</span>}</span></div>
                {c.lines.length ? (
                  <div className="sum-flowers">
                    {c.lines.map((l) => <div className="summary-line" key={l._id}><span>{l.stems} × {l.name}</span><span>{money(l.line)}</span></div>)}
                  </div>
                ) : <p className="muted" style={{ fontSize: 14, margin: '6px 0' }}>Chưa chọn loại hoa nào.</p>}
                <div className="summary-line"><span>Tổng số cành</span><span>{c.stems}</span></div>
                {c.lines.length > 0 && (
                  <div className="summary-line"><span>Màu hoa</span><span className="summary-colors">{c.colors.map((n, i) => <span key={n}>{i > 0 && ' '}{colorDot(n)}{n}</span>)}</span></div>
                )}
                <div className="summary-line"><span>Phí kiểu dáng</span><span>{money(c.stylePrice)}</span></div>
                <div className="summary-line"><span>Tiền hoa</span><span>{money(c.flowerTotal)}</span></div>
                <div className="summary-line"><span>Phí giao hàng</span><span>{!c.subTotal ? '—' : c.ship ? money(c.ship) : 'Miễn phí'}</span></div>
                {!!(c.ship && c.subTotal) && <div className="hint">Đặt thêm {money(opts.shipping.freeFrom - c.subTotal)} để được miễn phí giao hàng.</div>}
                <div className="summary-line summary-total"><span>Tổng cộng</span><span>{money(c.total)}</span></div>
              </>
            )}
          </div>
          <button className="btn btn-block" style={{ marginTop: 14 }} disabled={busy || !opts}>
            {token ? (payment === 'VNPAY' ? 'Gửi đơn và thanh toán VNPay' : 'Gửi đơn') : <><Icon name="lock" /><span>Đăng nhập để gửi đơn</span></>}
          </button>
          <p className="hint">Giá tính theo bảng giá cửa hàng, không có phụ thu sau. Bạn huỷ được khi đơn còn ở trạng thái Chờ xác nhận.</p>
        </aside>
      </form>
      {/* Điện thoại: thanh tổng tiền luôn hiện ở đáy màn hình, bấm để xem đơn */}
      <a href="#summary" className="mobile-total">
        {c && <><span>{c.stems} cành{c.style ? ` · ${c.style.name}` : ''}</span><b>{money(c.total)}</b></>}
      </a>
    </main>
  );
}
