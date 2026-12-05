// Trang chi tiết sản phẩm: ảnh, thành phần hoa (tăng giảm số cành), số lượng, Thêm vào giỏ / Mua ngay,
// đánh giá khách hàng, sản phẩm liên quan.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import ProductCard, { CompareButton } from '../components/ProductCard.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { fmtDate, money, moneySigned, stars } from '../lib/format.js';
import { useCustomer, useGoLogin, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { validateForm } from '../lib/formMessage.js';
import { PATHS } from '../paths.js';

function Reviews({ productId, reload }) {
  const [list, setList] = useState(null);
  useEffect(() => {
    let alive = true;
    api(`/products/${productId}/reviews`)
      .then(({ data }) => { if (alive) setList(data); })
      .catch(() => { if (alive) setList([]); });
    return () => { alive = false; };
  }, [productId, reload]);
  if (!list) return null;
  if (!list.length) return <p className="muted">Chưa có đánh giá nào.</p>;
  return list.map((r) => (
    <div className="review" key={r._id}>
      <b>{r.user?.fullName || 'Khách'}</b> <span className="stars">{stars(r.rating)}</span>{' '}
      <span className="muted" style={{ fontSize: 13 }}>• {fmtDate(r.createdAt)}</span>
      <p style={{ margin: '4px 0 0' }}>{r.comment}</p>
    </div>
  ));
}

function ReviewForm({ productId, onDone }) {
  const { token } = useCustomer();
  const goLogin = useGoLogin();
  const [busy, setBusy] = useState(false);
  if (!token) {
    return <button type="button" className="btn btn-outline btn-block" onClick={goLogin}>Đăng nhập để viết đánh giá</button>;
  }
  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const f = new FormData(form);
    setBusy(true);
    try {
      await api(`/products/${productId}/reviews`, { method: 'POST', body: { rating: Number(f.get('rating')), comment: f.get('comment') } });
      toast('Cảm ơn bạn đã đánh giá!');
      form.reset();
      onDone();
    } catch (err) { toast(err.message, 'err'); }
    setBusy(false);
  };
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="rv-rating">Số sao</label>
        {/* Không chọn sẵn 5 sao: khách phải tự chọn */}
        <select id="rv-rating" name="rating" defaultValue="" required>
          <option value="" disabled>-- Chọn số sao --</option>
          <option value="5">★★★★★ Tuyệt vời</option><option value="4">★★★★ Tốt</option><option value="3">★★★ Bình thường</option>
          <option value="2">★★ Chưa tốt</option><option value="1">★ Tệ</option>
        </select>
      </div>
      <div className="field"><label htmlFor="rv-comment">Nhận xét</label><textarea id="rv-comment" name="comment" rows="3" placeholder="Chia sẻ cảm nhận của bạn" /></div>
      <button className="btn btn-block" disabled={busy}>Gửi đánh giá</button>
    </form>
  );
}

function StemRow({ c, value, onChange }) {
  const f = c.flowerType;
  return (
    <tr>
      <td>{f.name}</td>
      <td>{f.pricePerStem ? money(f.pricePerStem) : '—'}</td>
      <td>
        {c.adjustable ? (
          <>
            <div className={value !== c.stems ? 'stem-ctrl changed' : 'stem-ctrl'}>
              <button type="button" className="dec" aria-label={`Giảm ${f.name}`} disabled={value <= c.minStems} onClick={() => onChange(Math.max(c.minStems, value - 1))}>−</button>
              <b aria-live="polite">{value}</b>
              <button type="button" className="inc" aria-label={`Tăng ${f.name}`} disabled={value >= c.maxStems} onClick={() => onChange(Math.min(c.maxStems, value + 1))}>+</button>
            </div>
            <small>Từ {c.minStems} đến {c.maxStems} cành</small>
          </>
        ) : (
          <>{c.stems}<small>Cố định</small></>
        )}
      </td>
    </tr>
  );
}

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { token } = useCustomer();
  const goLogin = useGoLogin();
  const { addToCart } = useCart();
  const [state, setState] = useState({ loading: true, error: '', product: null, rating: null, related: [] });
  const [stems, setStems] = useState({}); // số cành khách đang chọn: { flowerTypeId: số cành }
  const [mainImg, setMainImg] = useState(0);
  const [qty, setQty] = useState('1');
  const [reviewTick, setReviewTick] = useState(0);
  const [busy, setBusy] = useState(false);
  useTitle(state.product ? state.product.name : 'Chi tiết sản phẩm');

  useEffect(() => {
    let alive = true;
    setState({ loading: true, error: '', product: null, rating: null, related: [] });
    api(`/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!alive) return;
        const product = { ...res.data, components: res.data.components.filter((c) => c.flowerType) };
        setStems(Object.fromEntries(product.components.map((c) => [c.flowerType._id, c.stems])));
        setMainImg(0);
        setQty('1');
        setState({ loading: false, error: '', product, rating: res.rating, related: res.related || [] });
      })
      .catch((e) => { if (alive) setState({ loading: false, error: e.message, product: null, rating: null, related: [] }); });
    return () => { alive = false; };
  }, [slug]);

  const product = state.product;
  // Tiền chênh lệch = Σ (số cành chọn − số cành mặc định) × giá mỗi cành
  // (chỉ để hiển thị - server tự tính lại từ database khi thêm vào giỏ)
  const adjust = useMemo(() => (product
    ? product.components.reduce((s, c) => s + ((stems[c.flowerType._id] ?? c.stems) - c.stems) * (c.flowerType.pricePerStem || 0), 0)
    : 0), [product, stems]);
  const stemChanges = useCallback(() => product.components
    .filter((c) => stems[c.flowerType._id] !== c.stems)
    .map((c) => ({ flowerType: c.flowerType._id, stems: stems[c.flowerType._id] })), [product, stems]);
  const resetStems = () => setStems(Object.fromEntries(product.components.map((c) => [c.flowerType._id, c.stems])));

  if (state.loading) return <main className="container"><div className="detail"><p className="muted">Đang tải…</p></div></main>;
  if (state.error) {
    // Sản phẩm không tồn tại / đã ẩn: chỉ báo lỗi, không hiện khung đánh giá và sản phẩm liên quan
    return (
      <main className="container">
        <div className="detail">
          <div className="empty">{state.error}<br /><Link className="btn" style={{ marginTop: 14 }} to={PATHS.products}>Xem sản phẩm khác</Link></div>
        </div>
      </main>
    );
  }

  const onSale = product.salePrice != null && product.salePrice < product.originalPrice;
  const canAdjust = product.components.some((c) => c.adjustable);
  const soldOut = product.stock < 1;
  const images = product.images?.length ? product.images : [{ url: product.thumbnail }];
  const qtyNum = Math.floor(Number(qty)) || 0;
  const atMax = !soldOut && qtyNum >= product.stock; // đã chọn hết số còn trong kho

  // Số lượng phải là số nguyên từ 1 đến số còn trong kho. Gõ sai (0, số âm, số lẻ, để trống) thì báo lỗi và đưa về giá trị hợp lệ
  const validQty = () => {
    const n = Number(qty);
    if (String(qty).trim() === '' || !Number.isInteger(n) || n < 1) {
      toast('Số lượng phải là số nguyên từ 1 trở lên', 'err');
      setQty(String(Math.min(Math.max(Math.floor(n) || 1, 1), product.stock)));
      return null;
    }
    if (n > product.stock) { toast(`Chỉ còn ${product.stock} sản phẩm trong kho`, 'err'); setQty(String(product.stock)); return null; }
    return n;
  };
  const add = async (thenCheckout) => {
    const n = validQty();
    if (!n) return;
    setBusy(true);
    const ok = await addToCart(product._id, n, { stemChanges: stemChanges() });
    setBusy(false);
    if (ok && thenCheckout) navigate(PATHS.checkout); // Mua ngay: đi thẳng tới trang thanh toán
  };

  return (
    <main className="container">
      <div className="detail">
        <div className="gallery">
          <img className="main" src={images[mainImg]?.url || product.thumbnail} alt={product.name} />
          <div className="thumbs">
            {images.map((im, i) => (
              <button key={im.url + i} type="button" className={`thumb-btn${i === mainImg ? ' active' : ''}`} aria-label={`Xem ảnh ${i + 1} của ${product.name}`} aria-pressed={i === mainImg} onClick={() => setMainImg(i)}>
                <img src={im.url} alt="" width="76" height="90" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <div>{product.categories.map((c) => <Link key={c._id} className="tag" to={`${PATHS.products}?category=${encodeURIComponent(c.slug)}`}>{c.name}</Link>)}</div>
          <h1>{product.name}</h1>
          <p>
            <span className="stars">{stars(state.rating.average)}</span>{' '}
            <span className="muted">{state.rating.average || 0}/5 ({state.rating.count} đánh giá) • Đã bán {product.sold}</span>
          </p>
          <div className="price">{money(Math.max(product.price + adjust, 0))}{onSale && <del>{money(product.originalPrice + adjust)}</del>}</div>
          <div className="adjust-line">
            {adjust ? <>Điều chỉnh: <b>{moneySigned(adjust)}</b> so với mẫu gốc <button type="button" className="link" onClick={resetStems}>Đặt lại về mẫu gốc</button></> : null}
          </div>
          <p>{product.description}</p>
          <h4>Thành phần</h4>
          {canAdjust && <p className="hint" style={{ marginTop: -6 }}>Bấm − / + để tăng giảm số cành, giá cập nhật theo giá mỗi cành.</p>}
          <table className="components">
            <tbody>
              <tr><th>Loại hoa</th><th>Giá mỗi cành</th><th>Số cành</th></tr>
              {product.components.map((c) => (
                <StemRow key={c.flowerType._id} c={c} value={stems[c.flowerType._id] ?? c.stems} onChange={(v) => setStems((s) => ({ ...s, [c.flowerType._id]: v }))} />
              ))}
            </tbody>
          </table>
          <Link className="custom-hint" to={PATHS.custom}>
            <span className="hand"><Icon name="pointRight" /></span>
            <span>Muốn tự chọn kiểu dáng và loại hoa? <b>Đặt hoa theo yêu cầu</b></span>
          </Link>
          <p className="muted">Còn lại: <b>{product.stock}</b> sản phẩm</p>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            {!token ? (
              <button type="button" className="btn" disabled={soldOut} onClick={goLogin}>
                {soldOut ? 'Hết hàng' : <><Icon name="lock" /><span>Đăng nhập để đặt hàng</span></>}
              </button>
            ) : (
              <>
                <div className="qty">
                  <button type="button" aria-label="Giảm số lượng" disabled={qtyNum <= 1} onClick={() => setQty(String(Math.max(1, (qtyNum || 1) - 1)))}>−</button>
                  <input value={qty} type="number" min="1" max={product.stock} aria-label="Số lượng" onChange={(e) => setQty(e.target.value)} onBlur={validQty} />
                  <button type="button" aria-label="Tăng số lượng" disabled={atMax} title={atMax ? 'Đã đạt số lượng tối đa còn trong kho' : ''} onClick={() => setQty(String(Math.min(product.stock, qtyNum + 1)))}>+</button>
                </div>
                <button type="button" className="btn" disabled={soldOut || busy} onClick={() => add(false)}>{soldOut ? 'Hết hàng' : 'Thêm vào giỏ'}</button>
                <button type="button" className="btn btn-outline" disabled={soldOut || busy} onClick={() => add(true)}>Mua ngay</button>
              </>
            )}
            <CompareButton productId={product._id} className="btn btn-outline btn-sm" />
          </div>
          {token && atMax && <p className="qty-note">Bạn đã chọn tối đa {product.stock} sản phẩm còn trong kho.</p>}
          {!token && <p className="hint guest-hint">Bạn đang xem với tư cách khách: vẫn xem giá, chỉnh số cành và so sánh được. Đăng nhập để thêm vào giỏ và đặt hàng.</p>}
        </div>
      </div>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="two-col">
          <div className="panel">
            <h2 style={{ fontSize: 24 }}>Đánh giá khách hàng</h2>
            <Reviews productId={product._id} reload={reviewTick} />
          </div>
          <div className="panel">
            <h3>Viết đánh giá</h3>
            <p className="muted" style={{ fontSize: 14 }}>Bạn cần đăng nhập và có đơn hàng đã hoàn thành với sản phẩm này.</p>
            <ReviewForm productId={product._id} onDone={() => setReviewTick((t) => t + 1)} />
          </div>
        </div>
      </section>

      {state.related.length > 0 && (
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="section-head"><h2>Có thể bạn cũng thích</h2></div>
          <div className="grid">{state.related.map((p) => <ProductCard key={p._id} product={p} />)}</div>
        </section>
      )}
    </main>
  );
}
