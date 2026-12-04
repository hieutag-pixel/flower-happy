import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { customerAuth } from './auth.js';
import { PATHS } from '../paths.js';

// Đọc phiên của một auth (khách hoặc admin); component tự vẽ lại khi đăng nhập/đăng xuất
export function useAuthStore(auth) {
  return useSyncExternalStore(auth.subscribe, auth.getSnapshot);
}

// Phiên khách: { token, user }
export const useCustomer = () => useAuthStore(customerAuth);

// Chuyển sang trang đăng nhập, đăng nhập xong quay lại trang đang xem
export function useGoLogin() {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  return useCallback(
    () => navigate(`${PATHS.login}?next=${encodeURIComponent(pathname + search + hash)}`),
    [navigate, pathname, search, hash],
  );
}

// Tiêu đề tab: "Giỏ hàng | Flowers Happy"
export function useTitle(title) {
  useEffect(() => {
    document.title = `${title} | Flowers Happy`;
  }, [title]);
}
