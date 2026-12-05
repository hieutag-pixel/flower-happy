// So sánh sản phẩm (tối đa 4, danh sách lưu trên trình duyệt)
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { useCustomer, useGoLogin, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS } from '../paths.js';

export default function Compare() {
  useTitle('So sánh sản phẩm');
  const { ids, toggle } = useCompare();
  const { addToCart } = useCart();
  const { token } = useCustomer();
  const goLogin = useGoLogin();
  const [items, setItems] = useState(null);
  const key = ids.join(',');

  useEffect(() => {
    if (!key) { setItems([]); return; }
    let alive = true;
    api(`/products/compare?ids=${key}`)
      .then(({ data }) => { if (alive) setItems(data); })
      .catch((e) => { if (alive) { setItems([]); toast(e.message, 'err'); } });
    return () => { alive = false; };
  }, [key]);

  const row = (label, fn) => <tr><th>{label}</th>{items.map((p) => <td key={p._id}>{fn(p)}</td>)}</tr>;

  return (
    <main className="container" style={{ paddingBottom: 56 }}>
      <h1 className="page-title">So sánh sản phẩm</h1>
      <div className="panel table-wrap">
        {!ids.length ? (
          <div className="empty">
            Chưa chọn sản phẩm nào. Bấm "+ So sánh" trên thẻ sản phẩm để thêm.<br />
            <Link className="btn" style={{ marginTop: 14 }} to={PATHS.products}>Xem sản phẩm</Link>
          </div>
        ) : !items ? null : (
          <table className="table compare-table">
            <tbody>
              {row('', (p) => (
                <><img src={p.thumbnail} alt={p.name} width="160" height="190" style={{ width: 160, height: 190, objectFit: 'cover' }} /><br /><Link to={PATHS.product(p.slug)}><b>{p.name}</b></Link></>
              ))}
              {row('Giá bán', (p) => <span className="price">{money(p.price)}</span>)}
              {row('Giá gốc', (p) => (p.originalPrice > p.price ? <del className="muted">{money(p.originalPrice)}</del> : '—'))}
              {row('Dịp / kiểu', (p) => p.categories.map((c) => <span className="tag" key={c._id}>{c.name}</span>))}
              {row('Thành phần', (p) => p.components.map((c, i) => <span key={i}>{i > 0 && <br />}{c.stems} {c.flowerType?.name || ''}</span>))}
              {row('Tăng giảm số cành', (p) => (p.components.some((c) => c.adjustable) ? 'Có' : 'Không'))}
              {row('Tồn kho', (p) => p.stock)}
              {row('Đã bán', (p) => p.sold)}
              {row('', (p) => (
                <>
                  {/* Giống thẻ sản phẩm: khách chưa đăng nhập thấy "Đăng nhập để mua" */}
                  {p.stock < 1 ? <button type="button" className="btn btn-sm" disabled>Hết hàng</button>
                    : token ? <button type="button" className="btn btn-sm" onClick={() => addToCart(p._id)} aria-label={`Thêm ${p.name} vào giỏ`}>Thêm vào giỏ</button>
                    : <button type="button" className="btn btn-outline btn-sm" onClick={goLogin}>Đăng nhập để mua</button>}{' '}
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => toggle(p._id)} aria-label={`Bỏ ${p.name} khỏi so sánh`}>Bỏ</button>
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
