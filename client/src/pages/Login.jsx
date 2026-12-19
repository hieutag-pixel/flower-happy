// Đăng nhập & đăng ký (trang khách). Đăng nhập ở đây LUÔN là phiên khách,
// trang quản trị có trang đăng nhập riêng (/admin/dang-nhap).
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { requestApi, SESSION_EXPIRED_KEY } from '../lib/api.js';
import { customerAuth } from '../lib/auth.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { PATHS, safeNext } from '../paths.js';
import { validateForm, fieldError, passwordError, PASSWORD_HINT } from '../lib/formMessage.js';

const linkStyle = { color: 'var(--brown)', fontWeight: 600 };

// Gửi form đăng nhập/đăng ký không kèm token cũ: nhập sai mật khẩu (401) không làm mất phiên đang có
function useAuthForm(path, prepare) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const body = prepare(Object.fromEntries(new FormData(form)), form);
    if (!body) return;
    setBusy(true);
    try {
      const { token, data } = await requestApi(null, path, { method: 'POST', body });
      customerAuth.save(token, data);
      toast(`Xin chào ${data.fullName}!`);
      setTimeout(() => navigate(safeNext(params.get('next')), { replace: true }), 600);
    } catch (err) {
      // Lỗi từ server: gắn vào ô liên quan để khách thấy ngay chỗ cần sửa
      const field = /email/i.test(err.message) ? 'email' : /mật khẩu/i.test(err.message) ? 'password' : /điện thoại/i.test(err.message) ? 'phone' : /địa chỉ/i.test(err.message) ? 'address' : null;
      if (field && form.elements.namedItem(field)) fieldError(form, field, err.message);
      else toast(err.message, 'err');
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
  // Bị đăng xuất vì phiên hết hạn (lib/api.js): báo rõ cho khách thay vì âm thầm đưa về trang chủ
  const [expired] = useState(() => {
    try {
      const v = sessionStorage.getItem(SESSION_EXPIRED_KEY);
      sessionStorage.removeItem(SESSION_EXPIRED_KEY);
      return !!v;
    } catch { return false; }
  });
  return (
    <main className="container">
      <form noValidate className="panel auth-box" onSubmit={onSubmit}>
        <h1 style={{ textAlign: 'center' }}>Đăng nhập</h1>
        {expired && <p className="notice" role="alert">Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại để tiếp tục.</p>}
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
  const { onSubmit, busy, keep } = useAuthForm('/auth/register', (body, form) => {
    if (passwordError(body.password)) { fieldError(form, 'password', passwordError(body.password)); return null; }
    if (body.password !== body.confirm) { fieldError(form, 'confirm', 'Mật khẩu nhập lại không khớp'); return null; }
    const { confirm, ...rest } = body;
    return rest;
  });
  return (
    <main className="container">
      <form noValidate className="panel auth-box" onSubmit={onSubmit}>
        <h1 style={{ textAlign: 'center' }}>Tạo tài khoản</h1>
        <div className="field"><label htmlFor="reg-name">Họ tên</label><input id="reg-name" name="fullName" required autoComplete="name" /></div>
        <div className="field"><label htmlFor="reg-email">Email</label><input id="reg-email" type="email" name="email" required autoComplete="email" /></div>
        <div className="field"><label htmlFor="reg-phone">Số điện thoại</label><input id="reg-phone" name="phone" type="tel" required pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" inputMode="tel" autoComplete="tel" /></div>
        <div className="field">
          <label htmlFor="reg-address">Địa chỉ giao hàng</label>
          <input id="reg-address" name="address" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" aria-describedby="reg-address-hint" />
          <small id="reg-address-hint" className="muted">Lưu làm địa chỉ mặc định, hiện sẵn khi bạn đặt hàng.</small>
        </div>
        <div className="field"><label htmlFor="reg-password">Mật khẩu</label><input id="reg-password" type="password" name="password" minLength={8} required autoComplete="new-password" aria-describedby="reg-password-hint" /><small id="reg-password-hint" className="muted">{PASSWORD_HINT}</small></div>
        <div className="field"><label htmlFor="reg-confirm">Nhập lại mật khẩu</label><input id="reg-confirm" type="password" name="confirm" minLength={8} required autoComplete="new-password" /></div>
        <button className="btn btn-block" disabled={busy}>Đăng ký</button>
        <p style={{ textAlign: 'center' }} className="muted">Đã có tài khoản? <Link to={PATHS.login + keep} style={linkStyle}>Đăng nhập</Link></p>
      </form>
    </main>
  );
}
