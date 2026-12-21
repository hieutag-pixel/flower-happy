// Khung trang quản trị: thanh menu bên trái (số đơn chờ xác nhận), tiêu đề mục, nội dung mục.
// Mỗi mục là một đường dẫn riêng (/admin/don-hang...) nên nút Back của trình duyệt quay về mục trước.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { useAuthStore, useTitle } from '../lib/hooks.js';
import { ADMIN_LOGIN, adminApi, adminAuth } from './adminAuth.js';
import { AdminPageContext } from './ui.jsx';

// [đường dẫn, mã mục cũ (#hash), tiêu đề menu, tiêu đề trang, icon]
export const ADMIN_TABS = [
  ['', 'dashboard', 'Báo cáo & thống kê', 'Báo cáo & thống kê', 'chart'],
  ['don-hang', 'orders', 'Đơn hàng chính', 'Đơn hàng chính', 'clipboard'],
  ['don-yeu-cau', 'custom', 'Đơn theo yêu cầu', 'Đơn theo yêu cầu', 'sliders'],
  ['san-pham', 'products', 'Sản phẩm', 'Quản lý sản phẩm', 'package'],
  ['loai-san-pham', 'categories', 'Loại sản phẩm', 'Loại sản phẩm (thẻ)', 'tag'],
  ['hoa', 'baseFlowers', 'Hoa', 'Hoa (tên giống hoa)', 'flower'],
  ['loai-hoa', 'flowers', 'Loại hoa', 'Loại hoa', 'flower'],
  ['mau-sac', 'colors', 'Màu sắc', 'Màu sắc', 'palette'],
  ['ma-giam-gia', 'discounts', 'Mã giảm giá', 'Mã giảm giá', 'ticket'],
  ['nguoi-dung', 'users', 'Người dùng', 'Người dùng', 'users'],
  ['danh-gia', 'reviews', 'Đánh giá', 'Đánh giá của khách', 'check'],
  ['bai-viet', 'posts', 'Bài viết', 'Bài viết', 'fileText'],
  ['banner', 'banners', 'Banner', 'Banner trang chủ', 'image'],
];

// Số đơn chờ xác nhận: trang đơn hàng gọi refresh() sau khi cập nhật đơn
const CountsContext = createContext({ refresh: () => {} });
export const useMenuCounts = () => useContext(CountsContext);

export default function AdminLayout() {
  const { token, user } = useAuthStore(adminAuth);
  const location = useLocation();
  const current = location.pathname.replace(/^\/admin\/?/, '').split('/')[0];
  const tab = ADMIN_TABS.find((t) => t[0] === current) || ADMIN_TABS[0];
  useTitle(`${tab[2]} - Quản trị`); // tab trình duyệt ghi tên mục đang mở, VD "Mã giảm giá - Quản trị | Flowers Happy"
  const navigate = useNavigate();
  const [counts, setCounts] = useState({ orders: 0, custom: 0 });
  const titleRef = useRef(null);
  const wantScroll = useRef(false);
  // Điện thoại/máy tính bảng: menu thu vào nút "Menu" trên thanh trên cùng, bấm mới mở
  // (trước đây menu dài khoảng 750px chiếm gần hết màn hình đầu, nội dung bị đẩy xuống dưới)
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  useEffect(() => {
    document.body.classList.add('admin');
    return () => document.body.classList.remove('admin');
  }, []);

  const refresh = useCallback(async () => {
    const count = (path) => adminApi(`${path}?status=pending&limit=1`).then((r) => r.pagination.total).catch(() => 0);
    const [orders, custom] = await Promise.all([count('/orders'), count('/custom-orders')]);
    setCounts({ orders, custom });
  }, []);
  const isAdmin = token && user?.role === 'admin';
  useEffect(() => { if (isAdmin) refresh(); }, [isAdmin, refresh]);

  const ready = useCallback(() => {
    if (!wantScroll.current) return;
    wantScroll.current = false;
    titleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);
  const pageCtx = useMemo(() => ({ ready }), [ready]);
  const countsCtx = useMemo(() => ({ refresh }), [refresh]);

  // Link cũ dạng /admin/#orders -> /admin/don-hang
  const oldTab = location.hash.slice(1);
  const legacy = oldTab && ADMIN_TABS.find((t) => t[1] === oldTab);
  if (legacy && location.pathname.replace(/\/+$/, '') === '/admin') return <Navigate to={`/admin/${legacy[0]}`} replace />;

  // Dùng phiên admin riêng, không phụ thuộc phiên khách
  if (!isAdmin) {
    if (token) adminAuth.clear();
    return <Navigate to={`${ADMIN_LOGIN}?next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  const onMenu = () => setMenuOpen(false);
  const pending = counts.orders + counts.custom;

  return (
    <CountsContext.Provider value={countsCtx}>
      <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <div className="side-top">
          <a href="/" className="side-logo"><img src="/images/logotrang.png" alt="Flowers Happy - về trang web" /></a>
          <span className="side-current">{tab[2]}</span>
          <button type="button" className="side-toggle" aria-expanded={menuOpen} aria-controls="menu" onClick={() => setMenuOpen((o) => !o)}>
            <Icon name={menuOpen ? 'close' : 'menu'} />
            <span>{menuOpen ? 'Đóng' : 'Menu'}</span>
            {!menuOpen && pending > 0 && <span className="menu-count" aria-label={`${pending} đơn chờ xác nhận`}>{pending}</span>}
          </button>
        </div>
        <nav id="menu">
          {ADMIN_TABS.map(([path, , label, , icon]) => (
            <NavLink key={path || "home"} to={`/admin/${path}`} end={!path} className={({ isActive }) => (isActive ? 'active' : '')} onClick={onMenu}>
              <Icon name={icon} />{label}
              {path === 'don-hang' && counts.orders > 0 && <span className="menu-count" title={`${counts.orders} đơn chờ xác nhận`}>{counts.orders}</span>}
              {path === 'don-yeu-cau' && counts.custom > 0 && <span className="menu-count" title={`${counts.custom} đơn chờ xác nhận`}>{counts.custom}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <span><Icon name="user" /><span>{user.fullName}</span></span>
          <a href="/"><Icon name="arrowLeft" />Về trang web</a>
          <button type="button" onClick={() => { adminAuth.clear(); navigate(ADMIN_LOGIN); }}><Icon name="logout" />Đăng xuất</button>
        </div>
      </aside>
      <main className="admin-main">
        <h1 ref={titleRef}>{tab[3]}</h1>
        <AdminPageContext.Provider value={pageCtx}>
          {/* key: đổi mục thì dựng lại nội dung từ đầu (bộ lọc, trang 1), như bản cũ */}
          <div key={tab[1]}><Outlet /></div>
        </AdminPageContext.Provider>
      </main>
    </CountsContext.Provider>
  );
}
