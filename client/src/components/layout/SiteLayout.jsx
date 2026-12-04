// Khung chung của web khách: header, nội dung trang, footer, thanh so sánh.
// Trang quản trị (/admin) không dùng khung này.
import { Outlet } from 'react-router-dom';
import Header from './Header.jsx';
import Footer from './Footer.jsx';
import CompareBar from './CompareBar.jsx';
import { CartProvider } from '../../context/CartContext.jsx';
import { CompareProvider } from '../../context/CompareContext.jsx';

export default function SiteLayout() {
  return (
    <CartProvider>
      <CompareProvider>
        <Header />
        <Outlet />
        <Footer />
        <CompareBar />
      </CompareProvider>
    </CartProvider>
  );
}
