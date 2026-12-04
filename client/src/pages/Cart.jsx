// Giỏ hàng: đổi số lượng, xoá, tạm tính
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { VariantInfo } from '../components/OrderBits.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';

function CartRow({ item: i, onChange }) {
  const [q, setQ] = useState(String(i.quantity));
  useEffect(() => setQ(String(i.quantity)), [i.quantity]);

  const update = async (n) => {
    try { onChange((await api(`/cart/items/${i._id}`, { method: 'PUT', body: { quantity: n } })).data); }
    catch (e) { toast(e.message, 'err'); setQ(String(i.quantity)); }
  };
  const commit = () => {
    const n = Number(q);
    if (n === i.quantity) return;
    if (!Number.isInteger(n) || n < 1) { toast('Số lượng phải là số nguyên từ 1 trở lên', 'err'); setQ(String(i.quantity)); return; }
    update(n);
  };
  const remove = async () => {
    try { onChange((await api(`/cart/items/${i._id}`, { method: 'DELETE' })).data); }
    catch (e) { toast(e.message, 'err'); }
  };

  return (
    <tr>
      <td>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <img src={i.product.thumbnail} alt="" />
          <div>
            <Link to={PATHS.product(i.product.slug)}><b>{i.product.name}</b></Link>
            <VariantInfo item={i} />
            {!i.available && <div style={{ color: 'var(--danger)', fontSize: 13 }}>{i.warning || 'Không đủ hàng / ngừng bán'}</div>}
          </div>
        </div>
      </td>
      <td>{money(i.unitPrice)}{!!i.adjustAmount && <div className="hint">Giá gốc {money(i.price)}</div>}</td>
      <td>
        <div className="qty">
          <button type="button" className="dec" aria-label="Giảm số lượng" onClick={() => i.quantity > 1 && update(i.quantity - 1)}>−</button>
          <input className="q" type="number" min="1" value={q} aria-label="Số lượng" onChange={(e) => setQ(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <button type="button" className="inc" aria-label="Tăng số lượng" onClick={() => update(i.quantity + 1)}>+</button>
        </div>
      </td>
      <td><b>{money(i.lineTotal)}</b></td>
      <td><button type="button" className="btn btn-outline btn-sm del" onClick={remove}>Xoá</button></td>
    </tr>
  );
}

export default function Cart() {
  useTitle('Giỏ hàng');
  const { refreshCount } = useCart();
  const [cart, setCart] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api('/cart').then(({ data }) => alive && setCart(data)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, []);

  const onChange = (data) => { setCart(data); refreshCount(); };
  const items = cart?.items || [];

  return (
    <main className="container">
      <h1 className="page-title">Giỏ hàng</h1>
      <div className="two-col">
        <div className="panel table-wrap">
          {error ? <div className="empty">{error}</div>
            : !cart ? <p className="muted">Đang tải…</p>
            : !items.length ? (
              <div className="empty">Giỏ hàng đang trống<br /><Link className="btn" style={{ marginTop: 14 }} to={PATHS.products}>Chọn hoa ngay</Link></div>
            ) : (
              <table className="table cart-table">
                <tbody>
                  <tr><th>Sản phẩm</th><th>Đơn giá</th><th>Số lượng</th><th>Thành tiền</th><th></th></tr>
                  {items.map((i) => <CartRow key={i._id} item={i} onChange={onChange} />)}
                </tbody>
              </table>
            )}
        </div>
        <div className="panel">
          <h3>Tạm tính</h3>
          <div className="summary-line"><span>Tiền hàng</span><b>{money(cart?.subTotal || 0)}</b></div>
          <p className="muted" style={{ fontSize: 13 }}>Phí giao hàng và mã giảm giá được áp dụng ở bước thanh toán.</p>
          {items.length > 0 && <Link to={PATHS.checkout} className="btn btn-block">Tiến hành đặt hàng</Link>}
          <Link to={PATHS.products} className="btn btn-outline btn-block" style={{ marginTop: 10 }}>Tiếp tục mua sắm</Link>
        </div>
      </div>
    </main>
  );
}
