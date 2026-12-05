// Gọi API backend (/api/*). Khi dev, Vite chuyển /api về http://localhost:5000 (vite.config.js).
import { customerAuth } from './auth.js';

const API = '/api';

// Chờ ms mili giây; huỷ được bằng AbortSignal
const wait = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
});

// Gọi API với token của một phiên (auth). onUnauthorized: xử lý khi token hết hạn / không đủ quyền
export async function requestApi(auth, path, opts = {}, onUnauthorized) {
  const headers = { ...(opts.headers || {}) };
  if (auth && auth.token) headers.Authorization = `Bearer ${auth.token}`;
  let body = opts.body;
  if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(body); }
  const method = opts.method || 'GET';
  let res;
  // Đọc dữ liệu (GET) mà máy chủ không trả lời trong chốc lát (backend đang khởi động lại, proxy của Vite
  // báo lỗi 500 không kèm nội dung, 502-504) thì tự thử lại 3 lần (chờ tổng cộng 3 giây), để trang không bị trống phải chuyển
  // trang mới hiện. Thao tác ghi (POST/PUT/DELETE) không thử lại để tránh tạo đơn trùng.
  for (let attempt = 0; ; attempt += 1) {
    const canRetry = method === 'GET' && attempt < 3;
    try {
      res = await fetch(API + path, { method, headers, body, signal: opts.signal });
    } catch (e) {
      if (e.name === 'AbortError') throw e;
      if (canRetry) { await wait(500 * (attempt + 1), opts.signal); continue; }
      throw new Error('Không kết nối được máy chủ. Kiểm tra server đang chạy rồi thử lại.');
    }
    if (canRetry && res.status >= 500 && (res.status !== 500 || !(await res.clone().text()))) {
      await wait(500 * (attempt + 1), opts.signal);
      continue;
    }
    break;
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
