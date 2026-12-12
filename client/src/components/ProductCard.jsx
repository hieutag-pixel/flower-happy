// Thẻ sản phẩm dùng chung (trang chủ, danh sách sản phẩm, mục liên quan ở trang chi tiết)
import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { money, priceOf } from '../lib/format.js';
import { PATHS } from '../paths.js';

// Nút So sánh. className: kiểu nút (thẻ sản phẩm dùng 'compare-btn', trang chi tiết dùng 'btn btn-outline btn-sm')
export function CompareButton({ productId, className = 'compare-btn' }) {
  const { has, toggle } = useCompare();
  const on = has(productId);
  return (
    <button type="button" className={on ? `${className} on` : className} aria-pressed={on} onClick={() => toggle(productId)}>
      <Icon name={on ? 'check' : 'plus'} /><span>So sánh</span>
    </button>
  );
}

export default function ProductCard({ product: p }) {
  const { addToCart } = useCart();
  const [busy, setBusy] = useState(false);
  const price = p.price ?? priceOf(p);
  const onSale = p.salePrice != null && p.salePrice < p.originalPrice;
  const href = PATHS.product(p.slug);

  const add = async () => {
    setBusy(true);
    await addToCart(p._id);
    setBusy(false);
  };

  return (
    <div className="card">
      <div className="thumb">
        <Link to={href}><img src={p.thumbnail} alt={p.name} width="600" height="720" loading="lazy" /></Link>
        {onSale && <span className="sale">-{Math.round((1 - p.salePrice / p.originalPrice) * 100)}%</span>}
        <CompareButton productId={p._id} />
      </div>
      <div className="body">
        <Link to={href}><h3>{p.name}</h3></Link>
        <div className="price">{money(price)}{onSale && <del>{money(p.originalPrice)}</del>}</div>
        <div className="actions">
          {p.stock < 1 ? (
            <button type="button" className="btn" disabled>Hết hàng</button>
          ) : (
            <button type="button" className="btn" onClick={add} disabled={busy}>Thêm vào giỏ</button>
          )}
        </div>
      </div>
    </div>
  );
}
