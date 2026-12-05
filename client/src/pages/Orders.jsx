// Đơn hàng của tôi: 3 tab Đơn mua sẵn / Đơn theo yêu cầu / Đánh giá, lọc theo trạng thái, huỷ đơn.
// Tab Đánh giá: chỉ hiện các đơn mua sẵn đã hoàn thành để khách đánh giá sản phẩm ngay tại đây.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BankBox, StemChanges, VnpayPaid } from '../components/OrderBits.jsx';
import { api } from '../lib/api.js';
import { CUSTOM_STATUS, ORDER_STATUS, PAYMENT, fmtDate, fmtDateTime, money, stars } from '../lib/format.js';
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
        Giao: {fmtDate(o.deliveryDate)} {o.deliveryTimeSlot} • {PAYMENT[o.paymentMethod] || o.paymentMethod} ({o.paymentStatus === 'paid' ? 'đã thanh toán' : 'chưa thanh toán'})
        {o.cardMessage && <><br />Lời nhắn thiệp: “{o.cardMessage}”</>}
        {o.cancelReason && <><br />Lý do huỷ: {o.cancelReason}</>}
      </div>
      <VnpayPaid o={o} />
      {o.paymentMethod === 'BANKING' && o.paymentStatus !== 'paid' && open && <BankBox content={o.code} amount={o.total} />}
      {o.paymentMethod === 'VNPAY' && o.paymentStatus !== 'paid' && open && <VnpayButton o={o} type={type} />}
    </>
  );
}

function ShopOrder({ o, onCancel, onReview }) {
  return (
    <div className="panel" style={{ marginBottom: 16 }}>
      <div className="order-head">
        <div><b>Đơn {o.code}</b> <span className="muted">• {fmtDateTime(o.createdAt)}</span></div>
        <span className={`status ${o.status}`}>{ORDER_STATUS[o.status]}</span>
      </div>
      <table className="table order-items" style={{ margin: '10px 0' }}>
        <tbody>
          {o.items.map((i, k) => (
            <tr key={k}>
              <td style={{ width: 80 }}><img src={i.thumbnail} alt="" /></td>
              <td>{i.name} × {i.quantity}<StemChanges item={i} /></td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money((i.price + i.adjustAmount) * i.quantity)}</td>
              <td style={{ textAlign: 'right', width: 120 }}>
                {o.status === 'completed' && <button type="button" className="btn btn-outline btn-sm" onClick={onReview}>Đánh giá</button>}
              </td>
            </tr>
          ))}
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

function StarPicker({ name, value, onChange }) {
  return (
    <div className="star-pick" role="radiogroup" aria-label="Số sao">
      {[5, 4, 3, 2, 1].map((n) => (
        // input và label phải là anh em liền nhau: CSS dùng input:checked ~ label để tô sao
        <Fragment key={n}>
          <input type="radio" id={`${name}-${n}`} name={name} value={n} checked={n === value} onChange={() => onChange(n)} />
          <label htmlFor={`${name}-${n}`} title={`${n} sao`}>★</label>
        </Fragment>
      ))}
    </div>
  );
}

function ReviewItem({ item: i, review: r, keyName, onSaved }) {
  const [editing, setEditing] = useState(!r);
  const [rating, setRating] = useState(r ? r.rating : 5);
  const [comment, setComment] = useState(r ? r.comment || '' : '');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/products/${i.product}/reviews`, { method: 'POST', body: { rating, comment: comment.trim() } });
      toast('Cảm ơn bạn đã đánh giá!');
      onSaved();
    } catch (err) { toast(err.message, 'err'); setBusy(false); }
  };
  return (
    <div className="review-item">
      <img src={i.thumbnail} alt="" />
      <div className="review-body">
        <Link to={PATHS.product(i.product)}><b>{i.name}</b></Link>
        {r && !editing && (
          <div className="review-done">
            <span className="stars">{stars(r.rating)}</span> <span className="muted">Đã đánh giá</span>
            {r.comment && <p>{r.comment}</p>}
            <button type="button" className="link" onClick={() => setEditing(true)}>Sửa đánh giá</button>
          </div>
        )}
        {editing && (
          <form className="review-inline" onSubmit={submit}>
            <StarPicker name={keyName} value={rating} onChange={setRating} />
            <textarea name="comment" rows="2" maxLength={500} aria-label="Nhận xét" placeholder="Hoa có đúng như hình không? Giao hàng thế nào?" value={comment} onChange={(e) => setComment(e.target.value)} />
            <button className="btn btn-sm" disabled={busy}>{r ? 'Lưu đánh giá' : 'Gửi đánh giá'}</button>
          </form>
        )}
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
  const pending = orders.reduce((n, o) => n + o.items.filter((i) => !reviews[i.product]).length, 0);
  let idx = 0;
  return (
    <>
      <p className="muted" style={{ margin: '0 0 12px' }}>
        {pending ? <>Còn <b>{pending}</b> sản phẩm chưa đánh giá.</> : 'Bạn đã đánh giá hết các sản phẩm. Cảm ơn bạn!'}
      </p>
      {orders.map((o) => (
        <div className="panel" style={{ marginBottom: 16 }} key={o._id}>
          <div className="order-head">
            <div><b>Đơn {o.code}</b> <span className="muted">• {fmtDateTime(o.createdAt)}</span></div>
            <span className="status completed">{ORDER_STATUS.completed}</span>
          </div>
          {o.items.map((i) => {
            const k = `r${idx++}`;
            const r = reviews[i.product];
            // key đổi khi đánh giá đổi để form hiện lại đúng trạng thái sau khi lưu
            return <ReviewItem key={`${k}-${r?.updatedAt || r?._id || 'new'}`} keyName={k} item={i} review={r} onSaved={load} />;
          })}
        </div>
      ))}
    </>
  );
}

export default function Orders() {
  useTitle('Đơn hàng của tôi');
  const [params, setParams] = useSearchParams();
  const type = ['custom', 'review'].includes(params.get('type')) ? params.get('type') : 'shop';
  const [status, setStatus] = useState('');
  // Danh sách gắn với loại đơn đã tải: đổi tab thì không vẽ đơn của tab cũ bằng khung của tab mới
  const [loaded, setLoaded] = useState({ key: '', list: [] });
  const [tick, setTick] = useState(0);
  const announced = useRef(false);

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

  const changeType = (t) => {
    if (t === type) return;
    setStatus('');
    setParams(t === 'shop' ? {} : { type: t }, { replace: true });
  };

  const cancelOrder = async (o) => {
    const reason = window.prompt('Lý do huỷ đơn?', type === 'custom' ? 'Tôi muốn đổi lựa chọn khác' : 'Tôi muốn đổi sản phẩm khác');
    if (reason === null) return;
    const path = type === 'custom' ? `/custom-orders/${o._id}/cancel` : `/orders/${o._id}/cancel`;
    try { await api(path, { method: 'PUT', body: { reason } }); toast('Đã huỷ đơn hàng'); setTick((t) => t + 1); }
    catch (e) { toast(e.message, 'err'); }
  };

  // Nút "Đánh giá" ở đơn hoàn thành: chuyển sang tab Đánh giá
  const openReviewTab = () => { changeType('review'); window.scrollTo({ top: 0 }); };

  const orders = loaded.key === `${type}|${status}|${tick}` ? loaded.list : null;
  const tabs = { '': 'Tất cả', ...(type === 'custom' ? CUSTOM_STATUS : ORDER_STATUS) };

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
              {type === 'custom'
                ? <>Chưa có đơn theo yêu cầu nào.<br /><Link className="btn" style={{ marginTop: 14 }} to={PATHS.custom}>Đặt hoa theo yêu cầu</Link></>
                : 'Chưa có đơn hàng nào.'}
            </div>
          )
          : orders.map((o) => (type === 'custom'
            ? <CustomOrderCard key={o._id} o={o} onCancel={cancelOrder} />
            : <ShopOrder key={o._id} o={o} onCancel={cancelOrder} onReview={openReviewTab} />))}
      </div>
    </main>
  );
}
