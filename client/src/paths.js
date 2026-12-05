// Đường dẫn các trang của bản React. Dùng PATHS thay vì gõ chuỗi để đổi một chỗ là đổi cả site.
export const PATHS = {
  home: '/',
  products: '/san-pham',
  product: (slug) => `/san-pham/${encodeURIComponent(slug)}`,
  compare: '/so-sanh',
  cart: '/gio-hang',
  checkout: '/thanh-toan',
  vnpayReturn: '/thanh-toan/ket-qua',
  vnpaySimulator: '/thanh-toan/vnpay-gia-lap',
  custom: '/dat-theo-yeu-cau',
  orders: '/don-hang',
  account: '/tai-khoan',
  posts: '/bai-viet',
  post: (slug) => `/bai-viet/${encodeURIComponent(slug)}`,
  login: '/dang-nhap',
  register: '/dang-ky',
  admin: '/admin',
  adminLogin: '/admin/dang-nhap',
};

// Đường dẫn .html của bản cũ -> đường dẫn mới, để link cũ (bookmark, ?next=...) vẫn mở đúng trang.
// Trang có ?slug= thì slug thành một phần của đường dẫn, các tham số khác giữ nguyên.
export const LEGACY_PAGES = {
  '/index.html': PATHS.home,
  '/products.html': PATHS.products,
  '/product.html': { slugTo: PATHS.product, fallback: PATHS.products },
  '/compare.html': PATHS.compare,
  '/cart.html': PATHS.cart,
  '/checkout.html': PATHS.checkout,
  '/custom.html': PATHS.custom,
  '/orders.html': PATHS.orders,
  '/account.html': PATHS.account,
  '/posts.html': PATHS.posts,
  '/post.html': { slugTo: PATHS.post, fallback: PATHS.posts },
  '/login.html': PATHS.login,
  '/register.html': PATHS.register,
  '/admin/login.html': PATHS.adminLogin,
  '/admin/index.html': PATHS.admin,
};

export function legacyTarget(pathname, search) {
  const rule = LEGACY_PAGES[pathname];
  if (!rule) return null;
  const params = new URLSearchParams(search);
  let path = rule;
  if (typeof rule === 'object') {
    const slug = params.get('slug');
    params.delete('slug');
    path = slug ? rule.slugTo(slug) : rule.fallback;
  }
  const rest = params.toString();
  return rest ? `${path}?${rest}` : path;
}

// Chỉ cho quay lại trang nội bộ của web khách sau khi đăng nhập (giống bản cũ):
// chặn link ra ngoài (//... hoặc /\..., trình duyệt hiểu \ như /) và link vào trang quản trị
export function safeNext(next) {
  const ok = next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\') && !next.startsWith('/admin');
  return ok ? next : PATHS.home;
}
