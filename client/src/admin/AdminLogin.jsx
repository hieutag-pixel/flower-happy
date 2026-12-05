// Đăng nhập trang quản trị: chỉ nhận tài khoản role 'admin', lưu vào phiên admin riêng
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon.jsx';
import { requestApi } from '../lib/api.js';
import { useAuthStore, useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { adminAuth } from './adminAuth.js';
import { validateForm } from '../lib/formMessage.js';

const safeAdminNext = (next) => (next && next.startsWith('/admin') && !next.startsWith('/admin/dang-nhap') && !next.includes('\\') ? next : '/admin');

export default function AdminLogin() {
  useTitle('Đăng nhập quản trị');
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { token, user } = useAuthStore(adminAuth);
  const [busy, setBusy] = useState(false);
  const warned = useRef(false);

  useEffect(() => {
    document.body.classList.add('admin-login');
    return () => document.body.classList.remove('admin-login');
  }, []);
  useEffect(() => {
    if (params.get('expired') && !warned.current) {
      warned.current = true;
      toast('Phiên quản trị đã hết hạn hoặc không đủ quyền, vui lòng đăng nhập lại', 'err');
    }
  }, [params]);

  // Đã đăng nhập admin rồi thì vào thẳng trang quản trị
  if (token && user?.role === 'admin' && !busy) return <Navigate to={safeAdminNext(params.get('next'))} replace />;

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm(e.currentTarget)) return;
    setBusy(true);
    try {
      // Gọi API không kèm token (null) để không dùng nhầm phiên khách
      const { token: t, data } = await requestApi(null, '/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) });
      if (data.role !== 'admin') throw new Error('Tài khoản không có quyền quản trị');
      adminAuth.save(t, data);
      toast(`Xin chào ${data.fullName}`);
      setTimeout(() => navigate(safeAdminNext(params.get('next')), { replace: true }), 500);
    } catch (err) {
      toast(err.message, 'err');
      setBusy(false);
    }
  };

  return (
    <form noValidate className="login-card" onSubmit={onSubmit}>
      <img src="/images/logo-sm.png" alt="Flowers Happy" className="login-logo" />
      <h1>Đăng nhập quản trị</h1>
      <p className="muted">Chỉ dành cho tài khoản quản trị viên của cửa hàng.</p>
      <div className="field"><label htmlFor="al-email">Email</label><input id="al-email" type="email" name="email" required autoComplete="username" /></div>
      <div className="field"><label htmlFor="al-pass">Mật khẩu</label><input id="al-pass" type="password" name="password" required autoComplete="current-password" /></div>
      <button className="btn btn-block" disabled={busy}>Đăng nhập</button>
      <a href="/" className="back-link"><Icon name="arrowLeft" />Về trang web</a>
    </form>
  );
}
