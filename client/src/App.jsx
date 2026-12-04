// Danh sách trang của web. Web khách nằm trong SiteLayout (header/footer);
// trang quản trị /admin là một nhánh riêng, có phiên đăng nhập riêng (fh_admin_token).
import { Route, Routes } from 'react-router-dom';
import SiteLayout from './components/layout/SiteLayout.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import ToastHost from './components/ToastHost.jsx';
import CatchAll from './pages/NotFound.jsx';
import Pending from './pages/Pending.jsx';
import { LoginPage, RegisterPage } from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Products from './pages/Products.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Compare from './pages/Compare.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import CustomOrder from './pages/CustomOrder.jsx';
import Orders from './pages/Orders.jsx';
import Account from './pages/Account.jsx';
import RequireCustomer from './components/RequireCustomer.jsx';

// Trang chưa chuyển sang React: [đường dẫn, tiêu đề, bước dự kiến, trang bản cũ]
const PENDING = [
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
            <Route key={path} path={path} element={<Pending title={title} step={step} oldPath={oldPath} />} />
          ))}
          <Route index element={<Home />} />
          <Route path="san-pham" element={<Products />} />
          <Route path="san-pham/:slug" element={<ProductDetail />} />
          <Route path="so-sanh" element={<Compare />} />
          <Route path="gio-hang" element={<RequireCustomer><Cart /></RequireCustomer>} />
          <Route path="don-hang" element={<RequireCustomer><Orders /></RequireCustomer>} />
          <Route path="tai-khoan" element={<RequireCustomer><Account /></RequireCustomer>} />
          <Route path="dat-theo-yeu-cau" element={<CustomOrder />} />
          <Route path="thanh-toan" element={<RequireCustomer><Checkout /></RequireCustomer>} />
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
          <Route path="*" element={<CatchAll />} />
        </Route>
      </Routes>
    </>
  );
}
