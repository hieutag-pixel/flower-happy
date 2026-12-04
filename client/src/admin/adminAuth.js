// Phiên đăng nhập TRANG QUẢN TRỊ, tách riêng với phiên khách hàng (localStorage fh_admin_token / fh_admin_user).
// Cùng một trình duyệt có thể vừa đăng nhập khách (tab 1) vừa đăng nhập admin (tab 2).
import { createAuth } from '../lib/auth.js';
import { requestApi } from '../lib/api.js';

export const adminAuth = createAuth({ tokenKey: 'fh_admin_token', userKey: 'fh_admin_user' });

export const ADMIN_LOGIN = '/admin/dang-nhap';

// Gọi API bằng token admin. Khi 401/403 chỉ xoá phiên admin rồi về trang đăng nhập quản trị, KHÔNG đụng phiên khách
export function adminApi(path, opts = {}) {
  return requestApi(adminAuth, path, opts, (status) => {
    if (status === 401 || status === 403) {
      adminAuth.clear();
      window.location.assign(`${ADMIN_LOGIN}?expired=1`);
    }
  });
}

// Tải ảnh lên server (POST /api/upload), trả về đường dẫn ảnh
export async function uploadImage(file) {
  const fd = new FormData();
  fd.append('image', file);
  const r = await adminApi('/upload', { method: 'POST', body: fd });
  return r.url;
}
