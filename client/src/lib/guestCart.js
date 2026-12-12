// Giỏ hàng của khách CHƯA đăng nhập: lưu trong trình duyệt (localStorage).
// Mỗi dòng: { product: <mã sản phẩm>, quantity, stemChanges: [{ flowerType, stems }] }.
// Giá, tồn kho, số cành do máy chủ tính lại mỗi lần đọc (POST /api/cart/guest), ở đây chỉ giữ lựa chọn của khách.
// Khi khách đăng nhập, CartContext chuyển các dòng này vào giỏ của tài khoản rồi xoá giỏ tạm.
import { api } from './api.js';

const KEY = 'fh_guest_cart';
const listeners = new Set();

const stemKey = (changes = []) => changes.map((c) => `${c.flowerType}:${c.stems}`).sort().join(',');

export const guestCart = {
  read() {
    try {
      const list = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  },
  write(list) {
    try {
      if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
      else localStorage.removeItem(KEY);
    } catch { /* trình duyệt chặn lưu trữ: bỏ qua */ }
    listeners.forEach((l) => l());
  },
  count() { return this.read().reduce((s, i) => s + (Number(i.quantity) || 0), 0); },
  // Thêm vào danh sách (cùng sản phẩm, cùng số cành thì cộng dồn). Trả về danh sách mới, CHƯA lưu
  withItem(product, quantity, stemChanges = []) {
    const list = this.read();
    const changes = stemChanges.map((c) => ({ flowerType: String(c.flowerType), stems: Number(c.stems) }));
    const same = list.find((i) => i.product === product && stemKey(i.stemChanges) === stemKey(changes));
    if (same) same.quantity += quantity;
    else list.push({ product, quantity, stemChanges: changes });
    return list;
  },
  setQuantity(index, quantity) {
    const list = this.read();
    if (list[index]) { list[index].quantity = quantity; this.write(list); }
  },
  remove(index) {
    const list = this.read();
    list.splice(index, 1);
    this.write(list);
  },
  clear() { this.write([]); },
  subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
};

// "g3" -> 3 (mã dòng giỏ tạm do máy chủ đặt theo vị trí)
export const guestIndex = (id) => Number(String(id).slice(1));

// Hỏi máy chủ giá và tồn kho của giỏ tạm (list mặc định là giỏ đang lưu)
export const fetchGuestCart = (list = guestCart.read()) =>
  api('/cart/guest', { method: 'POST', body: { items: list } }).then((r) => r.data);

// Thông tin trang thanh toán khách đang điền dở trước khi đi đăng nhập (đăng nhập xong điền lại)
const DRAFT_KEY = 'fh_checkout_draft';
export const checkoutDraft = {
  save(d) { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* bỏ qua */ } },
  take() {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null');
      sessionStorage.removeItem(DRAFT_KEY);
      return d;
    } catch { return null; }
  },
};

// Mã giảm giá khách áp dụng ở giỏ hàng, mang sang trang thanh toán
const CODE_KEY = 'fh_discount_code';
export const cartDiscount = {
  get() { try { return sessionStorage.getItem(CODE_KEY) || ''; } catch { return ''; } },
  set(code) { try { if (code) sessionStorage.setItem(CODE_KEY, code); else sessionStorage.removeItem(CODE_KEY); } catch { /* bỏ qua */ } },
};
