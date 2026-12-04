// Danh sách trang của web. Web khách nằm trong SiteLayout (header/footer);
// trang quản trị /admin là một nhánh riêng, có phiên đăng nhập riêng (fh_admin_token).
import { Route, Routes } from 'react-router-dom';
import SiteLayout from './components/layout/SiteLayout.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import ToastHost from './components/ToastHost.jsx';
import CatchAll from './pages/NotFound.jsx';
import Pending from './pages/Pending.jsx';
import { LoginPage, RegisterPage } from './pages/Login.jsx';

// Trang chưa chuyển sang React: [đường dẫn, tiêu đề, bước dự kiến, trang bản cũ]
const PENDING = [
  ['/', 'Hoa tươi giao nhanh', 52, '/index.html'],
  ['san-pham', 'Sản phẩm', 52, '/products.html'],
  ['san-pham/:slug', 'Chi tiết sản phẩm', 53, '/products.html'],
  ['so-sanh', 'So sánh sản phẩm', 53, '/compare.html'],
  ['gio-hang', 'Giỏ hàng', 54, '/cart.html'],
  ['thanh-toan', 'Thanh toán', 54, '/checkout.html'],
  ['dat-theo-yeu-cau', 'Đặt hoa theo yêu cầu', 55, '/custom.html'],
  ['don-hang', 'Đơn hàng của tôi', 56, '/orders.html'],
  ['tai-khoan', 'Tài khoản', 56, '/account.html'],
  ['bai-viet', 'Bài viết', 57, '/posts.html'],
  ['bai-viet/:slug', 'Bài viết', 57, '/posts.html'],
];

export default function App() {
  return (
    <>
      <ScrollToTop />
      <ToastHost />
      <Routes>
        <Route path="/admin/*" element={<Pending title="Quản trị" step={58} oldPath="/admin/login.html" />} />
        <Route element={<SiteLayout />}>
          {PENDING.map(([path, title, step, oldPath]) => (
            <Route
              key={path}
              {...(path === '/' ? { index: true } : { path })}
              element={<Pending title={title} step={step} oldPath={oldPath} />}
            />
          ))}
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
          <Route path="*" element={<CatchAll />} />
        </Route>
      </Routes>
    </>
  );
}
