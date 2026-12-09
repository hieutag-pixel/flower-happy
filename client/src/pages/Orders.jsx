// Đơn hàng của tôi: 3 tab Đơn mua sẵn / Đơn theo yêu cầu / Đánh giá, lọc theo trạng thái, huỷ đơn.
// Tab Đánh giá: chỉ hiện các đơn mua sẵn đã hoàn thành để khách đánh giá sản phẩm ngay tại đây.
// Ở tab Đơn mua sẵn, nút "Đánh giá" của đơn hoàn thành mở một ô đánh giá nhỏ ngay dưới sản phẩm, không phải chuyển tab.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BankBox, StemChanges, VnpayPaid } from '../components/OrderBits.jsx';
import { api } from '../lib/api.js';
import { CUSTOM_STATUS, ORDER_STATUS, PAYMENT, fmtDate, fmtDateTime, money, payState, stars } from '../lib/format.js';
import { promptDialog } from '../lib/dialog.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';
import { payWithVnpay } from '../lib/vnpay.js';

const TYPES = [['shop', 'Đơn mua sẵn'], ['custom', 'Đơn theo yêu cầu'], ['review', 'Đánh giá']];

// Nút thanh toán VNPay cho đơn chọn VNPay mà chưa trả (khách huỷ giữa chừng, link hết hạn...)
function VnpayButton({ o, type }) {
  const [busy, setBusy] = useState(false);
  const pay = async () => {
    setBusy(true);
    try { await payWithVnpay(type, o._id); } catch (e) { toast(e.message, 'err'); setBusy(false); }
  };
  return (
    <div className="vnp-due">
      <span>Đơn chưa thanh toán: <b>{money(o.total)}</b></span>
      <button type="button" className="btn btn-sm" disabled={busy} onClick={pay}>{busy ? 'Đang mở VNPay...' : 'Thanh toán VNPay'}</button>
    </div>
  );
}

// Phần chung: người nhận, giao hàng, thanh toán, chuyển khoản / VNPay
function Delivery({ o, type }) {
  const open = !['cancelled', 'completed'].includes(o.status);
  return (
    <>
      <div className="muted" style={{ fontSize: 14 }}>
        Người nhận: <b>{o.receiverName}</b> – {o.receiverPhone} – {o.shippingAddress}<br />
        Giao: {fmtDate(o.deliveryDate)} {o.deliveryTimeSlot} • {PAYMENT[o.paymentMethod] || o.paymentMethod} ({payState(o)})
        {o.cardMessage && <><br />Lời nhắn thiệp: “{o.cardMessage}”</>}
        {o.cancelReason && <><br />Lý do huỷ: {o.cancelReason}</>}
      </div>
      <VnpayPaid o={o} />
      {o.paymentMethod === 'BANKING' && o.paymentStatus !== 'paid' && open && <BankBox content={o.code} amount={o.total} />}
      {o.paymentMethod === 'VNPAY' && o.paymentStatus !== 'paid' && open && <VnpayButton o={o} type={type} />}
    </>
  );
}

function ShopOrder({ o, onCancel, reviews, onReviewed }) {
  const [openFor, setOpenFor] = useState(null); // dòng sản phẩm đang mở ô đánh giá
  const done = o.status === 'completed';
  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <div className="order-head">
        <div><b>Đơn {o.code}</b> <span className="muted">• {fmtDateTime(o.createdAt)}</span></div>
        <span className={`status ${o.status}`}>{ORDER_STATUS[o.status]}</span>
      </div>
      <table className="table order-items" style={{ margin: '10px 0' }}>
        <tbody>
          {o.items.map((i, k) => {
            const r = reviews[String(i.product)];
            const isOpen = openFor === k;
            const boxId = `rv-${o._id}-${k}`;
            return (
              <Fragment key={k}>
                <tr>
                  <td style={{ width: 80 }}><img src={i.thumbnail} alt="" /></td>
                  <td>{i.name} × {i.quantity}<StemChanges item={i} /></td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money((i.price + i.adjustAmount) * i.quantity)}</td>
                  <td style={{ textAlign: 'right', width: 130 }}>
                    {done && (r && !isOpen
                      ? (
                        <div className="review-mini">
                          <span className="stars" aria-label={`Đã đánh giá ${r.rating} sao`}>{stars(r.rating)}</span>
                          <button type="button" className="link" aria-controls={boxId} aria-expanded={false} onClick={() => setOpenFor(k)}>Sửa đánh giá</button>
                        </div>
                      )
                      : (
                        <button type="button" className="btn btn-outline btn-sm" aria-controls={boxId} aria-expanded={isOpen} onClick={() => setOpenFor(isOpen ? null : k)}>
                          {isOpen ? 'Đóng' : 'Đánh giá'}
                        </button>
                      ))}
                  </td>
                </tr>
                {isOpen && (
                  <tr className="review-box-row">
                    <td colSpan={4}>
                      <div className="review-box" id={boxId}>
                        <div className="review-box-head">
                          <b>{r ? 'Sửa đánh giá' : 'Đánh giá'} “{i.name}”</b>
                          <Link to={PATHS.product(i.product)} className="muted">Xem sản phẩm</Link>
                        </div>
                        <ReviewForm productId={i.product} review={r} keyName={boxId} autoFocus
                          onSaved={() => { setOpenFor(null); onReviewed(); }} onCancel={() => setOpenFor(null)} />
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <Delivery o={o} type="shop" />
      <div className="order-foot">
        <div>
          Tạm tính {money(o.subTotal)} + Ship {money(o.shippingFee)}{o.discountAmount ? ` − Giảm ${money(o.discountAmount)} (${o.discountCode})` : ''}{' '}
          = <b className="price">{money(o.total)}</b>
        </div>
        {o.status === 'pending' && o.paymentStatus !== 'paid' && <button type="button" className="btn btn-outline btn-sm" onClick={() => onCancel(o)}>Huỷ đơn</button>}
      </div>
    </div>
  );
}

function CustomOrderCard({ o, onCancel }) {
  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <div className="order-head">
        <div><b>Đơn {o.code}</b> <span className="variant custom">Theo yêu cầu</span> <span className="muted">• {fmtDateTime(o.createdAt)}</span></div>
        <span className={`status ${o.status}`}>{CUSTOM_STATUS[o.status]}</span>
      </div>
      <table className="table custom-lines" style={{ margin: '10px 0' }}>
        <tbody>
          <tr>
            <td><b>{o.styleName}</b>{o.colorTone && ` · màu hoa: ${o.colorTone}`}{o.note && <div className="composition">{o.note}</div>}</td>
            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(o.stylePrice)}</td>
          </tr>
          {o.flowers.map((f, k) => (
            <tr key={k}>
              <td>{f.stems} × {f.flowerName} <span className="muted">({money(f.pricePerStem)}/cành)</span></td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(f.stems * f.pricePerStem)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {o.adminNote && <div className="shop-note"><b>Cửa hàng nhắn:</b> {o.adminNote}</div>}
      <Delivery o={o} type="custom" />
      <div className="order-foot">
        <div>Kiểu dáng {money(o.stylePrice)} + Hoa {money(o.flowerTotal)} + Ship {money(o.shippingFee)} = <b className="price">{money(o.total)}</b></div>
        {o.status === 'pending' && o.paymentStatus !== 'paid' && <button type="button" className="btn btn-outline btn-sm" onClick={() => onCancel(o)}>Huỷ đơn</button>}
      </div>
    </div>
  );
}

const STAR_TEXT = { 1: 'Rất tệ', 2: 'Chưa hài lòng', 3: 'Bình thường', 4: 'Hài lòng', 5: 'Rất hài lòng' };

function StarPicker({ name, value, onChange, invalid }) {
  return (
    <div className="star-row">
      <div className={`star-pick${invalid ? ' invalid' : ''}`} role="radiogroup" aria-label="Số sao" aria-invalid={invalid || undefined}>
        {[5, 4, 3, 2, 1].map((n) => (
          // input và label phải là anh em liền nhau: CSS dùng input:checked ~ label để tô sao
          <Fragment key={n}>
            <input type="radio" id={`${name}-${n}`} name={name} value={n} checked={n === value} onChange={() => onChange(n)} />
            <label htmlFor={`${name}-${n}`} title={`${n} sao – ${STAR_TEXT[n]}`}><span aria-hidden="true">★</span><span className="sr-only">{n} sao</span></label>
          </Fragment>
        ))}
      </div>
      <span className={invalid ? 'star-hint err' : 'star-hint muted'}>{value ? `${value} sao – ${STAR_TEXT[value]}` : 'Chọn số sao'}</span>
    </div>
  );
}

// Ô chọn sao + nhận xét. Dùng ở tab Đánh giá và ở ô đánh giá nhỏ trong từng đơn
function ReviewForm({ productId, review: r, keyName, onSaved, onCancel, autoFocus }) {
  // Đánh giá mới bắt đầu ở 0 sao: khách phải tự chọn, bấm nhầm "Gửi" không tạo đánh giá 5 sao
  const [rating, setRating] = useState(r ? r.rating : 0);
  const [comment, setComment] = useState(r ? r.comment || '' : '');
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState(false);
  const formRef = useRef(null);
  useEffect(() => {
    // Mở ô đánh giá thì đưa con trỏ vào hàng sao, người dùng bàn phím chọn sao được ngay
    if (autoFocus) formRef.current?.querySelector('input:checked, input')?.focus({ preventScroll: true });
  }, [autoFocus]);
  const submit = async (e) => {
    e.preventDefault();
    if (!rating) { setMissing(true); toast('Vui lòng chọn số sao (1 đến 5) trước khi gửi', 'err'); return; }
    setBusy(true);
    try {
      await api(`/products/${productId}/reviews`, { method: 'POST', body: { rating, comment: comment.trim() } });
      toast(r ? 'Đã lưu đánh giá' : 'Cảm ơn bạn đã đánh giá!');
      onSaved();
    } catch (err) { toast(err.message, 'err'); setBusy(false); }
  };
  return (
    <form ref={formRef} className="review-inline" onSubmit={submit} noValidate>
      <StarPicker name={keyName} value={rating} onChange={(n) => { setRating(n); setMissing(false); }} invalid={missing} />
      <textarea name="comment" rows="2" maxLength={500} aria-label="Nhận xét" placeholder="Hoa có đúng như hình không? Giao hàng thế nào?" value={comment} onChange={(e) => setComment(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-sm" disabled={busy}>{busy ? 'Đang gửi...' : r ? 'Lưu đánh giá' : 'Gửi đánh giá'}</button>
        {onCancel && <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>{r ? 'Huỷ sửa' : 'Để sau'}</button>}
      </div>
    </form>
  );
}

function ReviewItem({ item: i, review: r, orderCodes, keyName, onSaved }) {
  const [editing, setEditing] = useState(!r);
  return (
    <div className="review-item">
      <img src={i.thumbnail} alt="" />
      <div className="review-body">
        <Link to={PATHS.product(i.product)}><b>{i.name}</b></Link>
        <div className="muted" style={{ fontSize: 13 }}>Đã mua ở đơn {orderCodes.join(', ')}</div>
        {r && !editing && (
          <div className="review-done">
            <span className="stars" aria-label={`${r.rating} sao`}>{stars(r.rating)}</span> <span className="muted">Đã đánh giá</span>
            {r.comment && <p>{r.comment}</p>}
            <button type="button" className="link" onClick={() => setEditing(true)}>Sửa đánh giá</button>
          </div>
        )}
        {editing && <ReviewForm productId={i.product} review={r} keyName={keyName} onSaved={onSaved} onCancel={r ? () => setEditing(false) : null} />}
      </div>
    </div>
  );
}

function ReviewTab() {
  const [state, setState] = useState(null);
  const load = useCallback(() => {
    Promise.all([api('/orders/my?status=completed'), api('/reviews/my')])
      .then(([{ data: orders }, { data: reviews }]) => setState({ orders, reviews: Object.fromEntries(reviews.map((r) => [String(r.product), r])) }))
      .catch((e) => toast(e.message, 'err'));
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!state) return null;
  const { orders, reviews } = state;
  if (!orders.length) {
    return <div className="panel empty">Chưa có đơn hàng nào hoàn thành để đánh giá.<br /><span className="muted" style={{ fontSize: 14 }}>Đơn giao xong sẽ hiện ở đây.</span></div>;
  }
  // Mỗi người chỉ có một đánh giá cho một sản phẩm, nên gộp theo sản phẩm: mua ở nhiều đơn vẫn hiện một lần
  const byProduct = new Map();
  orders.forEach((o) => o.items.forEach((i) => {
    const key = String(i.product);
    if (!byProduct.has(key)) byProduct.set(key, { item: i, codes: [] });
    const entry = byProduct.get(key);
    if (!entry.codes.includes(o.code)) entry.codes.push(o.code);
  }));
  const products = [...byProduct.values()];
  const todo = products.filter((p) => !reviews[p.item.product]);
  const done = products.filter((p) => reviews[p.item.product]);
  const render = (p, k) => {
    const r = reviews[p.item.product];
    // key đổi khi đánh giá đổi để form hiện lại đúng trạng thái sau khi lưu
    return <ReviewItem key={`${p.item.product}-${r?.updatedAt || r?._id || 'new'}`} keyName={`r${k}`} item={p.item} orderCodes={p.codes} review={r} onSaved={load} />;
  };
  return (
    <>
      <p className="muted" style={{ margin: '0 0 12px' }}>
        {todo.length ? <>Còn <b>{todo.length}</b> sản phẩm chưa đánh giá.</> : 'Bạn đã đánh giá hết các sản phẩm. Cảm ơn bạn!'}
      </p>
      {todo.length > 0 && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <h3 style={{ marginTop: 0 }}>Chưa đánh giá</h3>
          {todo.map((p, k) => render(p, `t${k}`))}
        </div>
      )}
      {done.length > 0 && (
        <div className="panel" style={{ marginBottom: 16 }}>
          <h3 style={{ marginTop: 0 }}>Đã đánh giá</h3>
          {done.map((p, k) => render(p, `d${k}`))}
        </div>
      )}
    </>
  );
}

export default function Orders() {
  useTitle('Đơn hàng của tôi');
  const [params, setParams] = useSearchParams();
  const type = ['custom', 'review'].includes(params.get('type')) ? params.get('type') : 'shop';
  // Bộ lọc trạng thái nằm trên URL (?status=...) để F5, Back hoặc gửi link vẫn giữ nguyên
  const statusList = type === 'custom' ? CUSTOM_STATUS : ORDER_STATUS;
  const status = statusList[params.get('status')] ? params.get('status') : '';
  const setStatus = (k) => {
    const next = new URLSearchParams(params);
    next.delete('new');
    if (k) next.set('status', k); else next.delete('status');
    setParams(next, { replace: true });
  };
  // Danh sách gắn với loại đơn đã tải: đổi tab thì không vẽ đơn của tab cũ bằng khung của tab mới
  const [loaded, setLoaded] = useState({ key: '', list: [] });
  const [tick, setTick] = useState(0);
  const announced = useRef(false);
  // Đánh giá của khách theo sản phẩm, để nút ở đơn hoàn thành biết sản phẩm nào đã đánh giá
  const [reviews, setReviews] = useState({});
  const [reviewTick, setReviewTick] = useState(0);

  useEffect(() => {
    const code = params.get('new');
    if (code && !announced.current) { announced.current = true; toast(`Đơn ${code} đã được tạo. Cửa hàng sẽ liên hệ xác nhận sớm!`); }
  }, [params]);

  useEffect(() => {
    if (type === 'review') return;
    let alive = true;
    const key = `${type}|${status}|${tick}`;
    const base = type === 'custom' ? '/custom-orders/my' : '/orders/my';
    api(`${base}${status ? `?status=${status}` : ''}`)
      .then(({ data }) => alive && setLoaded({ key, list: data }))
      .catch((e) => { if (alive) { setLoaded({ key, list: [] }); toast(e.message, 'err'); } });
    return () => { alive = false; };
  }, [type, status, tick]);

  useEffect(() => {
    if (type !== 'shop') return;
    let alive = true;
    api('/reviews/my')
      .then(({ data }) => alive && setReviews(Object.fromEntries(data.map((r) => [String(r.product), r]))))
      .catch(() => {});
    return () => { alive = false; };
  }, [type, reviewTick]);

  const changeType = (t) => {
    if (t === type) return;
    setParams(t === 'shop' ? {} : { type: t }, { replace: true });
  };

  const cancelOrder = async (o) => {
    const reason = await promptDialog({
      title: `Huỷ đơn ${o.code}`,
      message: 'Bạn cho cửa hàng biết lý do huỷ đơn nhé (có thể sửa câu gợi ý):',
      defaultValue: type === 'custom' ? 'Tôi muốn đổi lựa chọn khác' : 'Tôi muốn đổi sản phẩm khác',
      okText: 'Huỷ đơn',
      cancelText: 'Giữ đơn',
      danger: true,
    });
    if (reason === null) return;
    const path = type === 'custom' ? `/custom-orders/${o._id}/cancel` : `/orders/${o._id}/cancel`;
    try { await api(path, { method: 'PUT', body: { reason } }); toast('Đã huỷ đơn hàng'); setTick((t) => t + 1); }
    catch (e) { toast(e.message, 'err'); }
  };

  const orders = loaded.key === `${type}|${status}|${tick}` ? loaded.list : null;
  const tabs = { '': 'Tất cả', ...statusList };

  return (
    <main className="container" style={{ paddingBottom: 56 }}>
      <h1 className="page-title">Đơn hàng của tôi</h1>
      <div className="seg" role="tablist" aria-label="Loại đơn">
        {TYPES.map(([t, label]) => (
          <button key={t} type="button" role="tab" className={t === type ? 'active' : ''} aria-selected={t === type} onClick={() => changeType(t)}>{label}</button>
        ))}
      </div>
      {/* tab Đánh giá chỉ có đơn hoàn thành, không cần lọc */}
      <div className={type === 'review' ? 'chips hidden' : 'chips'} style={{ marginBottom: 18 }}>
        {Object.entries(tabs).map(([k, v]) => (
          <button key={k || 'all'} type="button" className={k === status ? 'chip active' : 'chip'} aria-pressed={k === status} onClick={() => setStatus(k)}>{v}</button>
        ))}
      </div>
      <div>
        {type === 'review' ? <ReviewTab />
          : !orders ? null
          : !orders.length ? (
            <div className="panel empty">
              {type === 'custom' && !status
                ? <>Chưa có đơn theo yêu cầu nào.<br /><Link className="btn" style={{ marginTop: 14 }} to={PATHS.custom}>Đặt hoa theo yêu cầu</Link></>
                : status ? <>Không có đơn nào ở trạng thái “{tabs[status]}”.<br /><button type="button" className="btn btn-outline" style={{ marginTop: 14 }} onClick={() => setStatus('')}>Xem tất cả đơn</button></> : 'Chưa có đơn hàng nào.'}
            </div>
          )
          : orders.map((o) => (type === 'custom'
            ? <CustomOrderCard key={o._id} o={o} onCancel={cancelOrder} />
            : <ShopOrder key={o._id} o={o} onCancel={cancelOrder} reviews={reviews} onReviewed={() => setReviewTick((t) => t + 1)} />))}
      </div>
    </main>
  );
}
