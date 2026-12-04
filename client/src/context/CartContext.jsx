// Số lượng trong giỏ (badge ở header) và hàm thêm vào giỏ dùng chung cho mọi trang khách
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { customerAuth } from '../lib/auth.js';
import { useLocation } from 'react-router-dom';
import { useCustomer, useGoLogin } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { token } = useCustomer();
  const goLogin = useGoLogin();
  const [count, setCount] = useState(0);
  const seq = useRef(0); // bỏ kết quả cũ nếu đã có lần tải mới hơn (ví dụ vừa đăng xuất)

  const refreshCount = useCallback(async () => {
    const mine = ++seq.current;
    if (!customerAuth.token) { setCount(0); return; }
    try {
      const { data } = await api('/cart');
      if (mine === seq.current) setCount(data.count);
    } catch { /* bỏ qua, giữ số cũ */ }
  }, []);

  // Bản cũ tải lại cả trang mỗi lần chuyển trang nên số trong giỏ luôn mới.
  // Bản React hỏi lại server khi đăng nhập/đăng xuất và mỗi lần đổi trang.
  const { pathname } = useLocation();
  useEffect(() => { refreshCount(); }, [token, pathname, refreshCount]);

  // Thêm vào giỏ. options: { stemChanges: [{ flowerType, stems }] }. Trả về true nếu thành công
  const addToCart = useCallback(async (productId, quantity = 1, options = {}) => {
    if (!customerAuth.token) {
      toast('Vui lòng đăng nhập để đặt hàng. Đang chuyển tới trang đăng nhập...', 'err');
      setTimeout(goLogin, 1500);
      return false;
    }
    try {
      await api('/cart/items', { method: 'POST', body: { productId, quantity, stemChanges: options.stemChanges || [] } });
      toast('Đã thêm vào giỏ hàng');
      refreshCount();
      return true;
    } catch (e) {
      toast(e.message, 'err');
      return false;
    }
  }, [goLogin, refreshCount]);

  const value = useMemo(() => ({ count, refreshCount, addToCart }), [count, refreshCount, addToCart]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
