// Thanh thông báo trên cùng + header (logo, menu, ô tìm kiếm, giỏ hàng, tài khoản).
// Trên điện thoại (≤ 800px): nút menu mở danh sách trang, ô tìm kiếm nằm trong menu (style.css).
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../Icon.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { customerAuth } from '../../lib/auth.js';
import { useCustomer } from '../../lib/hooks.js';
import { PATHS } from '../../paths.js';

const NAV = [
  [PATHS.home, 'Trang chủ'],
  [PATHS.products, 'Sản phẩm'],
  [PATHS.custom, 'Đặt hoa theo yêu cầu'],
  [PATHS.posts, 'Bài viết'],
  [PATHS.compare, 'So sánh'],
];

function SearchForm({ className, placeholder, query, onSearch, enterKeyHint }) {
  return (
    <form className={className} role="search" onSubmit={onSearch}>
      {/* key: đổi trang/đổi từ khoá thì ô nhập hiện lại từ khoá đang tìm */}
      <input key={query} name="q" placeholder={placeholder} defaultValue={query} aria-label="Tìm kiếm" enterKeyHint={enterKeyHint} />
      <button aria-label="Tìm"><Icon name="search" /></button>
    </form>
  );
}

export default function Header() {
  const { user } = useCustomer();
  const { count } = useCart();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const userMenuRef = useRef(null);
  const query = new URLSearchParams(location.search).get('q') || '';

  // Đổi trang: đóng menu điện thoại, đóng menu tài khoản (menu mở bằng :focus-within nên bỏ focus)
  useEffect(() => {
    setMenuOpen(false);
    const el = document.activeElement;
    if (el && userMenuRef.current?.contains(el)) el.blur();
  }, [location.pathname, location.search]);

  const onSearch = (e) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget).get('q') || '').trim();
    navigate(q ? `${PATHS.products}?q=${encodeURIComponent(q)}` : PATHS.products);
  };

  const logout = () => {
    customerAuth.clear();
    navigate(PATHS.home);
  };

  return (
    <>
      <div className="topbar">
        Giao hoa nhanh 2 giờ nội thành <span className="sep">•</span> Miễn phí giao hàng cho đơn từ 500.000đ <span className="sep">•</span> Tặng thiệp viết tay
      </div>
      <header className="header">
        <div className="container">
          <button
            type="button"
            className="menu-toggle icon-btn"
            aria-label="Menu"
            aria-expanded={menuOpen}
            aria-controls="site-nav"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Icon name="menu" />
          </button>
          <Link to={PATHS.home} className="logo"><img src="/images/logo-sm.png" alt="Flowers Happy" /></Link>
          <nav id="site-nav" className={menuOpen ? 'nav open' : 'nav'}>
            {NAV.map(([to, text]) => (
              <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'active' : '')}>{text}</NavLink>
            ))}
            <SearchForm className="nav-search" placeholder="Tìm bó hoa, loại hoa..." query={query} onSearch={onSearch} enterKeyHint="search" />
          </nav>
          <SearchForm className="search" placeholder="Tìm bó hoa..." query={query} onSearch={onSearch} />
          <div className="header-actions">
            <Link to={PATHS.cart} className="icon-link" aria-label="Giỏ hàng" title="Giỏ hàng">
              <Icon name="bag" />
              <span className={count ? 'badge' : 'badge hidden'} id="cartCount">{count}</span>
            </Link>
            {user ? (
              <div className="user-menu" tabIndex={0} ref={userMenuRef}>
                <span className="user-trigger">
                  <span className="icon-link"><Icon name="user" /></span>
                  <span className="user-name">{String(user.fullName || '').split(' ').pop()}</span>
                  <Icon name="chevronDown" />
                </span>
                <div className="dropdown">
                  <Link to={PATHS.account}>Tài khoản của tôi</Link>
                  <Link to={PATHS.orders}>Đơn hàng của tôi</Link>
                  <button type="button" onClick={logout}>Đăng xuất</button>
                </div>
              </div>
            ) : (
              <Link to={PATHS.login} className="btn btn-sm">Đăng nhập</Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
