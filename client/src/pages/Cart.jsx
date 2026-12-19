// Giỏ hàng: đổi số lượng, xoá, tạm tính, mã giảm giá.
// Chưa đăng nhập vẫn dùng được: giỏ lưu trong trình duyệt (lib/guestCart.js), máy chủ chỉ tính giá.
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { VariantInfo } from '../components/OrderBits.jsx';
import DiscountBox from '../components/DiscountBox.jsx';
import { useCart } from '../context/CartContext.jsx';
import { api } from '../lib/api.js';
import { money } from '../lib/format.js';
import { cartDiscount, fetchGuestCart, guestCart, guestIndex } from '../lib/guestCart.js';
import { useCustomer, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { confirmDialog } from '../lib/dialog.js';
import { PATHS } from '../paths.js';

// max: số tối đa dòng này được đặt = tồn kho trừ các dòng khác cùng sản phẩm (khác số cành)
function CartRow({ item: i, max, onChange, guest }) {
  // Tên kèm loại (mẫu gốc / mẫu tuỳ chỉnh) để biết đang bỏ dòng nào khi cùng sản phẩm có nhiều dòng
  const label = i.variantLabel ? `${i.product.name} (${i.variantLabel})` : i.product.name;
  const [q, setQ] = useState(String(i.quantity));
  useEffect(() => setQ(String(i.quantity)), [i.quantity]);
  const atMax = i.quantity >= max;

  const update = async (n) => {
    try {
      if (guest) { guestCart.setQuantity(guestIndex(i._id), n); onChange(await fetchGuestCart()); return; }
      onChange((await api(`/cart/items/${i._id}`, { method: 'PUT', body: { quantity: n } })).data);
    } catch (e) { toast(e.message, 'err'); setQ(String(i.quantity)); }
  };
  const remove = async () => {
    try {
      let data;
      if (guest) { guestCart.remove(guestIndex(i._id)); data = await fetchGuestCart(); }
      else ({ data } = await api(`/cart/items/${i._id}`, { method: 'DELETE' }));
      toast(`Đã bỏ "${label}" khỏi giỏ hàng`);
      onChange(data, true);
    } catch (e) { toast(e.message, 'err'); }
  };
  // Giảm về 0 nghĩa là bỏ sản phẩm: hỏi khách trước cho chắc
  const askRemove = async () => {
    const ok = await confirmDialog({ title: 'Bỏ sản phẩm', message: `Số lượng về 0 sẽ bỏ "${label}" khỏi giỏ hàng. Bạn chắc chắn chứ?`, okText: 'Bỏ khỏi giỏ', cancelText: 'Giữ lại', danger: true });
    if (ok) remove();
    else setQ(String(i.quantity));
  };
  const commit = () => {
    const n = Number(q);
    if (n === i.quantity) return;
    if (String(q).trim() !== '' && n === 0) { askRemove(); return; }
    if (!Number.isInteger(n) || n < 1) { toast('Số lượng phải là số nguyên từ 1 trở lên', 'err'); setQ(String(i.quantity)); return; }
    if (n > max) { toast(`Chỉ còn ${max} sản phẩm, đã đặt số lượng tối đa`, 'err'); setQ(String(max)); if (max !== i.quantity) update(max); return; }
    update(n);
  };

  return (
    <tr>
      <td>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <img src={i.product.thumbnail} alt="" width="64" height="64" />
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
          <button type="button" className="dec" aria-label={`Giảm số lượng ${label}`} title={i.quantity > 1 ? '' : 'Bỏ sản phẩm khỏi giỏ'} onClick={() => (i.quantity > 1 ? update(i.quantity - 1) : askRemove())}>−</button>
          <input className="q" type="number" min="0" max={max} value={q} aria-label={`Số lượng ${label}`} onChange={(e) => setQ(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          <button type="button" className="inc" aria-label={`Tăng số lượng ${label}`} disabled={atMax} title={atMax ? 'Đã đạt số lượng tối đa còn trong kho' : ''} onClick={() => update(i.quantity + 1)}>+</button>
        </div>
        {atMax && <div className="qty-note">Đã đạt số lượng tối đa (còn {max} sản phẩm)</div>}
      </td>
      <td><b>{money(i.lineTotal)}</b></td>
      <td><button type="button" className="btn btn-outline btn-sm del" onClick={remove} aria-label={`Xoá ${label} khỏi giỏ hàng`}>Xoá</button></td>
    </tr>
  );
}

export default function Cart() {
  useTitle('Giỏ hàng');
  const { refreshCount, merging } = useCart();
  const { token } = useCustomer();
  const guest = !token;
  const navigate = useNavigate();
  const [cart, setCart] = useState(null);
  const [error, setError] = useState('');
  // Mã giảm giá chỉ dùng khi đã đăng nhập; mã áp dụng ở đây được mang sang trang thanh toán
  const [applied, setApplied] = useState(() => (token ? cartDiscount.get() : ''));
  const [totals, setTotals] = useState(null);
  const [vouchers, setVouchers] = useState([]);

  useEffect(() => {
    if (merging) return; // vừa đăng nhập, đang chuyển giỏ tạm vào tài khoản
    let alive = true;
    (guest ? fetchGuestCart() : api('/cart').then((r) => r.data))
      .then((data) => alive && setCart(data))
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [guest, merging]);

  // Đăng xuất / chưa đăng nhập thì bỏ mã đang nhớ
  useEffect(() => { if (guest) { setApplied(''); cartDiscount.set(''); } }, [guest]);

  // Tính tiền với mã giảm giá. Lỗi (mã sai) thì ném ra để ô mã báo lỗi và giữ mã cũ
  const preview = useCallback(async (code) => {
    const body = { discountCode: guest ? '' : code };
    if (guest) body.items = guestCart.read();
    const { data } = await api('/orders/preview', { method: 'POST', body });
    setTotals(data);
    if (!guest) api('/discounts/my').then(({ data: list }) => setVouchers(list)).catch(() => {});
    return data;
  }, [guest]);

  // Giỏ đổi (số lượng, xoá) thì tính lại; mã không còn dùng được (giỏ ít đi) thì bỏ mã
  useEffect(() => {
    if (!cart || !cart.items.length) { setTotals(null); return; }
    preview(applied).catch((e) => {
      if (!applied) return;
      toast(`Đã bỏ mã ${applied}: ${e.message}`, 'err');
      setApplied(''); cartDiscount.set('');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart]);

  const applyCode = async (code) => {
    await preview(code);
    setApplied(code);
    cartDiscount.set(code);
  };

  // removed: vừa bỏ một sản phẩm. Giỏ trống thì đưa khách về trang chủ để chọn hoa tiếp
  const onChange = (data, removed = false) => {
    setCart(data);
    refreshCount();
    if (removed && !data.items.length) {
      toast('Giỏ hàng đã trống. Mời bạn chọn thêm hoa nhé!');
      navigate(PATHS.home);
    }
  };
  const items = cart?.items || [];
  // Số tối đa mỗi dòng: tồn kho trừ số lượng các dòng khác cùng sản phẩm
  const maxOf = (it) => Math.max(it.product.stock - items.filter((x) => x._id !== it._id && x.product._id === it.product._id).reduce((s, x) => s + x.quantity, 0), 1);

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
                  {items.map((i) => <CartRow key={i._id} item={i} max={maxOf(i)} onChange={onChange} guest={guest} />)}
                </tbody>
              </table>
            )}
        </div>
        <div className="panel">
          <h3>Tạm tính</h3>
          <div className="summary-line"><span>Tiền hàng</span><b>{money(cart?.subTotal || 0)}</b></div>
          {items.length > 0 && (
            <>
              {guest
                ? <p className="discount-login">Bạn phải <Link to={`${PATHS.login}?next=${encodeURIComponent(PATHS.cart)}`}>đăng nhập</Link> mới áp dụng được mã giảm giá.</p>
                : <DiscountBox applied={applied} onApply={applyCode} vouchers={vouchers} id="cartDiscount" />}
              <div className="summary-line"><span>Giảm giá</span><span>{totals?.discountAmount ? `-${money(totals.discountAmount)}` : '0đ'}</span></div>
              <div className="summary-line"><span>Phí giao hàng</span><span>{totals ? (totals.shippingFee ? money(totals.shippingFee) : 'Miễn phí') : ''}</span></div>
              <div className="summary-line summary-total"><span>Tạm tính</span><span>{totals ? money(totals.total) : ''}</span></div>
              {guest && <p className="muted" style={{ fontSize: 13 }}>Bạn chưa đăng nhập: vẫn xem và điền thông tin thanh toán được, bấm Đặt hàng mới cần đăng nhập.</p>}
              <Link to={PATHS.checkout} className="btn btn-block" style={{ marginTop: 10 }}>Tiến hành đặt hàng</Link>
            </>
          )}
          <Link to={PATHS.products} className="btn btn-outline btn-block" style={{ marginTop: 10 }}>Tiếp tục mua sắm</Link>
        </div>
      </div>
    </main>
  );
}
