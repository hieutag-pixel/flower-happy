// Trang cần đăng nhập khách (giỏ hàng, thanh toán, đơn hàng, tài khoản).
// Chưa đăng nhập thì chuyển sang trang đăng nhập, đăng nhập xong quay lại đúng trang này.
import { Navigate, useLocation } from 'react-router-dom';
import { useCustomer } from '../lib/hooks.js';
import { PATHS } from '../paths.js';

export default function RequireCustomer({ children }) {
  const { token } = useCustomer();
  const { pathname, search, hash } = useLocation();
  if (!token) return <Navigate to={`${PATHS.login}?next=${encodeURIComponent(pathname + search + hash)}`} replace />;
  return children;
}
