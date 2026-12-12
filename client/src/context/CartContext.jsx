// Số lượng trong giỏ (badge ở header) và hàm thêm vào giỏ dùng chung cho mọi trang khách.
// Chưa đăng nhập: giỏ nằm trong trình duyệt (lib/guestCart.js). Đăng nhập xong thì chuyển giỏ tạm vào tài khoản.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { customerAuth } from '../lib/auth.js';
import { fetchGuestCart, guestCart } from '../lib/guestCart.js';
import { useCustomer } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { token } = useCustomer();
  const [count, setCount] = useState(0);
  const [merging, setMerging] = useState(false); // đang chuyển giỏ tạm vào tài khoản
  const seq = useRef(0); // bỏ kết quả cũ nếu đã có lần tải mới hơn (ví dụ vừa đăng xuất)
  const mergedFor = useRef(null);

  const refreshCount = useCallback(async () => {
    const mine = ++seq.current;
    if (!customerAuth.token) { setCount(guestCart.count()); return; }
    try {
      const { data } = await api('/cart');
      if (mine === seq.current) setCount(data.count);
    } catch { /* bỏ qua, giữ số cũ */ }
  }, []);

  // Bản React hỏi lại server khi đăng nhập/đăng xuất và mỗi lần đổi trang
  const { pathname } = useLocation();
  useEffect(() => { refreshCount(); }, [token, pathname, refreshCount]);
  useEffect(() => guestCart.subscribe(() => { if (!customerAuth.token) setCount(guestCart.count()); }), []);

  // Vừa đăng nhập mà trong trình duyệt còn giỏ tạm: thêm từng dòng vào giỏ của tài khoản rồi xoá giỏ tạm
  useEffect(() => {
    if (!token || mergedFor.current === token) return;
    mergedFor.current = token;
    const list = guestCart.read();
    if (!list.length) return;
    setMerging(true);
    (async () => {
      const failed = [];
      for (const it of list) {
        try {
          // eslint-disable-next-line no-await-in-loop
          await api('/cart/items', { method: 'POST', body: { productId: it.product, quantity: it.quantity, stemChanges: it.stemChanges || [] } });
        } catch (e) { failed.push(e.message); }
      }
      guestCart.clear();
      setMerging(false);
      refreshCount();
      if (failed.length) toast(`Có ${failed.length} sản phẩm không chuyển được vào giỏ: ${failed[0]}`, 'err');
      else toast('Đã chuyển giỏ hàng vào tài khoản của bạn');
    })();
  }, [token, refreshCount]);

  // Thêm vào giỏ. options: { stemChanges: [{ flowerType, stems }] }. Trả về true nếu thành công
  const addToCart = useCallback(async (productId, quantity = 1, options = {}) => {
    const stemChanges = options.stemChanges || [];
    if (!customerAuth.token) {
      // Giỏ tạm: hỏi máy chủ trước để báo ngay khi quá tồn kho hoặc số cành không hợp lệ
      const list = guestCart.withItem(String(productId), quantity, stemChanges);
      try {
        const cart = await fetchGuestCart(list);
        const rows = cart.items.filter((i) => String(i.product._id) === String(productId));
        if (!rows.length) throw new Error('Sản phẩm không tồn tại hoặc đã ngừng bán');
        const bad = rows.find((i) => i.warning);
        if (bad) throw new Error(bad.warning);
        const total = rows.reduce((s, i) => s + i.quantity, 0);
        if (total > rows[0].product.stock) throw new Error(`Chỉ còn ${rows[0].product.stock} sản phẩm trong kho`);
        guestCart.write(list);
        toast('Đã thêm vào giỏ hàng');
        return true;
      } catch (e) {
        toast(e.message, 'err');
        return false;
      }
    }
    try {
      await api('/cart/items', { method: 'POST', body: { productId, quantity, stemChanges } });
      toast('Đã thêm vào giỏ hàng');
      refreshCount();
      return true;
    } catch (e) {
      toast(e.message, 'err');
      return false;
    }
  }, [refreshCount]);

  const value = useMemo(() => ({ count, refreshCount, addToCart, merging }), [count, refreshCount, addToCart, merging]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
