// Nhánh trang quản trị (/admin/*). Tải riêng (lazy) nên CSS và code quản trị không làm nặng web khách.
import { Navigate, Route, Routes } from 'react-router-dom';
import '../styles/style.css';
import './admin.css';
import AdminLayout from './AdminLayout.jsx';
import AdminLogin from './AdminLogin.jsx';
import BannersAdmin from './pages/BannersAdmin.jsx';
import { BaseFlowersAdmin, CategoriesAdmin, ColorsAdmin, DiscountsAdmin, FlowersAdmin, PostsAdmin } from './pages/Catalog.jsx';
import Dashboard from './pages/Dashboard.jsx';
import OrdersAdmin from './pages/OrdersAdmin.jsx';
import ProductsAdmin from './pages/ProductsAdmin.jsx';
import UsersAdmin from './pages/UsersAdmin.jsx';
import ReviewsAdmin from './pages/ReviewsAdmin.jsx';

export default function AdminApp() {
  return (
    <Routes>
      <Route path="dang-nhap" element={<AdminLogin />} />
      <Route path="login.html" element={<Navigate to="/admin/dang-nhap" replace />} />
      <Route path="index.html" element={<Navigate to="/admin" replace />} />
      <Route element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="don-hang" element={<OrdersAdmin />} />
        <Route path="don-yeu-cau" element={<OrdersAdmin custom />} />
        <Route path="san-pham" element={<ProductsAdmin />} />
        <Route path="loai-san-pham" element={<CategoriesAdmin />} />
        <Route path="hoa" element={<BaseFlowersAdmin />} />
        <Route path="loai-hoa" element={<FlowersAdmin />} />
        <Route path="mau-sac" element={<ColorsAdmin />} />
        <Route path="ma-giam-gia" element={<DiscountsAdmin />} />
        <Route path="nguoi-dung" element={<UsersAdmin />} />
        <Route path="danh-gia" element={<ReviewsAdmin />} />
        <Route path="bai-viet" element={<PostsAdmin />} />
        <Route path="banner" element={<BannersAdmin />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
