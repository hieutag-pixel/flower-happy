// Danh sách trang của web. Web khách nằm trong SiteLayout (header/footer);
// trang quản trị /admin là một nhánh riêng, có phiên đăng nhập riêng (fh_admin_token).
import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import SiteLayout from './components/layout/SiteLayout.jsx';
import RequireCustomer from './components/RequireCustomer.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import ToastHost from './components/ToastHost.jsx';
import DialogHost from './components/DialogHost.jsx';
import Account from './pages/Account.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Compare from './pages/Compare.jsx';
import CustomOrder from './pages/CustomOrder.jsx';
import Home from './pages/Home.jsx';
import { LoginPage, RegisterPage } from './pages/Login.jsx';
import CatchAll from './pages/NotFound.jsx';
import Orders from './pages/Orders.jsx';
import { PostDetail, PostList } from './pages/Posts.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import VnpayReturn from './pages/VnpayReturn.jsx';
import VnpaySimulator from './pages/VnpaySimulator.jsx';
import VnpayScan from './pages/VnpayScan.jsx';
import Products from './pages/Products.jsx';

// Trang quản trị tải riêng: khách không phải tải code và CSS của quản trị
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

// Trang cần đăng nhập khách. Giỏ hàng và thanh toán thì không: chưa đăng nhập vẫn dùng được, bấm Đặt hàng mới đăng nhập
const mine = (page) => <RequireCustomer>{page}</RequireCustomer>;

export default function App() {
  return (
    <>
      <ScrollToTop />
      <ToastHost />
      <DialogHost />
      <Routes>
        {/* Cổng VNPay giả lập đứng riêng, không có header/footer của shop, giống khi sang trang VNPay thật */}
        <Route path="thanh-toan/vnpay-gia-lap" element={<VnpaySimulator />} />
        {/* Màn hình ví SPay giả lập, mở khi quét mã QR ở cổng VNPay giả lập */}
        <Route path="thanh-toan/vnpay-gia-lap/quet" element={<VnpayScan />} />
        <Route path="/admin/*" element={<Suspense fallback={null}><AdminApp /></Suspense>} />
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="san-pham" element={<Products />} />
          <Route path="san-pham/:slug" element={<ProductDetail />} />
          <Route path="so-sanh" element={<Compare />} />
          <Route path="dat-theo-yeu-cau" element={<CustomOrder />} />
          <Route path="bai-viet" element={<PostList />} />
          <Route path="bai-viet/:slug" element={<PostDetail />} />
          <Route path="gio-hang" element={<Cart />} />
          <Route path="thanh-toan" element={<Checkout />} />
          <Route path="thanh-toan/ket-qua" element={<VnpayReturn />} />
          <Route path="don-hang" element={mine(<Orders />)} />
          <Route path="tai-khoan" element={mine(<Account />)} />
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
          <Route path="*" element={<CatchAll />} />
        </Route>
      </Routes>
    </>
  );
}
