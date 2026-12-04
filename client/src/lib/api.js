// Gọi API backend (/api/*). Khi dev, Vite chuyển /api về http://localhost:5000 (vite.config.js).
import { customerAuth } from './auth.js';

const API = '/api';

// Gọi API với token của một phiên (auth). onUnauthorized: xử lý khi token hết hạn / không đủ quyền
export async function requestApi(auth, path, opts = {}, onUnauthorized) {
  const headers = { ...(opts.headers || {}) };
  if (auth && auth.token) headers.Authorization = `Bearer ${auth.token}`;
  let body = opts.body;
  if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  let res;
  try {
    res = await fetch(API + path, { method: opts.method || 'GET', headers, body, signal: opts.signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Không kết nối được máy chủ. Kiểm tra server đang chạy rồi thử lại.');
  }
  const json = await res.json().catch(() => ({ success: false, message: 'Máy chủ trả về dữ liệu không hợp lệ' }));
  if (onUnauthorized && auth && auth.token) onUnauthorized(res.status);
  if (!res.ok || json.success === false) throw new Error(json.message || `Lỗi ${res.status}`);
  return json;
}

// Gọi API phía khách: api('/products'), api('/cart/items', { method: 'POST', body: {...} }).
// Token khách hết hạn (401) thì đăng xuất và về trang chủ, giống bản cũ.
export function api(path, opts = {}) {
  return requestApi(customerAuth, path, opts, (status) => {
    if (status === 401) { customerAuth.clear(); window.location.assign('/'); }
  });
}
