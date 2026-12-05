// Đăng nhập & đăng ký (trang khách). Đăng nhập ở đây LUÔN là phiên khách,
// trang quản trị có trang đăng nhập riêng (/admin/dang-nhap).
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { requestApi } from '../lib/api.js';
import { customerAuth } from '../lib/auth.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS, safeNext } from '../paths.js';
import { validateForm } from '../lib/formMessage.js';

const linkStyle = { color: 'var(--brown)', fontWeight: 600 };

// Gửi form đăng nhập/đăng ký không kèm token cũ: nhập sai mật khẩu (401) không làm mất phiên đang có
function useAuthForm(path, prepare) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm(e.currentTarget)) return;
    const body = prepare(Object.fromEntries(new FormData(e.currentTarget)));
    if (!body) return;
    setBusy(true);
    try {
      const { token, data } = await requestApi(null, path, { method: 'POST', body });
      customerAuth.save(token, data);
      toast(`Xin chào ${data.fullName}!`);
      setTimeout(() => navigate(safeNext(params.get('next')), { replace: true }), 600);
    } catch (err) {
      toast(err.message, 'err');
      setBusy(false);
    }
  };
  // Giữ ?next=... khi chuyển qua lại giữa Đăng nhập và Đăng ký
  const keep = params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : '';
  return { onSubmit, busy, keep };
}

export function LoginPage() {
  useTitle('Đăng nhập');
  const { onSubmit, busy, keep } = useAuthForm('/auth/login', (body) => body);
  return (
    <main className="container">
      <form noValidate className="panel auth-box" onSubmit={onSubmit}>
        <h1 style={{ textAlign: 'center' }}>Đăng nhập</h1>
        <div className="field"><label htmlFor="login-email">Email</label><input id="login-email" type="email" name="email" required autoComplete="email" /></div>
        <div className="field"><label htmlFor="login-password">Mật khẩu</label><input id="login-password" type="password" name="password" required autoComplete="current-password" /></div>
        <button className="btn btn-block" disabled={busy}>Đăng nhập</button>
        <p style={{ textAlign: 'center' }} className="muted">Chưa có tài khoản? <Link to={PATHS.register + keep} style={linkStyle}>Đăng ký</Link></p>
      </form>
    </main>
  );
}

export function RegisterPage() {
  useTitle('Đăng ký');
  const { onSubmit, busy, keep } = useAuthForm('/auth/register', (body) => {
    if (body.password !== body.confirm) { toast('Mật khẩu nhập lại không khớp', 'err'); return null; }
    const { confirm, ...rest } = body;
    return rest;
  });
  return (
    <main className="container">
      <form noValidate className="panel auth-box" onSubmit={onSubmit}>
        <h1 style={{ textAlign: 'center' }}>Tạo tài khoản</h1>
        <div className="field"><label htmlFor="reg-name">Họ tên</label><input id="reg-name" name="fullName" required autoComplete="name" /></div>
        <div className="field"><label htmlFor="reg-email">Email</label><input id="reg-email" type="email" name="email" required autoComplete="email" /></div>
        <div className="field"><label htmlFor="reg-phone">Số điện thoại</label><input id="reg-phone" name="phone" type="tel" pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" autoComplete="tel" /></div>
        <div className="field"><label htmlFor="reg-password">Mật khẩu</label><input id="reg-password" type="password" name="password" minLength={6} required autoComplete="new-password" /></div>
        <div className="field"><label htmlFor="reg-confirm">Nhập lại mật khẩu</label><input id="reg-confirm" type="password" name="confirm" minLength={6} required autoComplete="new-password" /></div>
        <button className="btn btn-block" disabled={busy}>Đăng ký</button>
        <p style={{ textAlign: 'center' }} className="muted">Đã có tài khoản? <Link to={PATHS.login + keep} style={linkStyle}>Đăng nhập</Link></p>
      </form>
    </main>
  );
}
