// Khung chung của web khách: header, nội dung trang, footer, thanh so sánh.
// Trang quản trị (/admin) không dùng khung này.
import { Outlet, useLocation } from 'react-router-dom';
import ErrorBoundary from '../ErrorBoundary.jsx';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import CompareBar from './CompareBar.jsx';
import { CartProvider } from '../../context/CartContext.jsx';
import { CompareProvider } from '../../context/CompareContext.jsx';

export default function SiteLayout() {
  const { pathname } = useLocation();
  return (
    <CartProvider>
      <CompareProvider>
        <Header />
        <ErrorBoundary resetKey={pathname}><Outlet /></ErrorBoundary>
        <Footer />
        <CompareBar />
      </CompareProvider>
    </CartProvider>
  );
}
