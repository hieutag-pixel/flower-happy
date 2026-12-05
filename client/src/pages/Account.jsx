// Tài khoản: thông tin cá nhân, đổi mật khẩu, sổ địa chỉ
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { customerAuth } from '../lib/auth.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { validateForm } from '../lib/formMessage.js';

function InfoForm() {
  const [me, setMe] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    api('/auth/me').then(({ data }) => alive && setMe(data)).catch((e) => toast(e.message, 'err'));
    return () => { alive = false; };
  }, []);
  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm(e.currentTarget)) return;
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const { data } = await api('/auth/me', { method: 'PUT', body: { fullName: f.get('fullName'), phone: f.get('phone') } });
      customerAuth.setUser(data); // tên mới hiện ngay ở header
      toast('Đã lưu thông tin');
    } catch (err) { toast(err.message, 'err'); }
    setBusy(false);
  };
  return (
    <form noValidate className="panel" style={{ marginBottom: 22 }} onSubmit={onSubmit} key={me?._id || 'loading'}>
      <h3>Thông tin cá nhân</h3>
      <div className="field"><label htmlFor="ac-email">Email</label><input id="ac-email" name="email" disabled defaultValue={me?.email || ''} /></div>
      <div className="field"><label htmlFor="ac-name">Họ tên</label><input id="ac-name" name="fullName" required autoComplete="name" defaultValue={me?.fullName || ''} /></div>
      <div className="field"><label htmlFor="ac-phone">Số điện thoại</label><input id="ac-phone" name="phone" type="tel" autoComplete="tel" defaultValue={me?.phone || ''} /></div>
      <button className="btn" disabled={busy || !me}>Lưu thay đổi</button>
    </form>
  );
}

function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm(e.currentTarget)) return;
    const form = e.currentTarget;
    setBusy(true);
    try {
      await api('/auth/password', { method: 'PUT', body: Object.fromEntries(new FormData(form)) });
      toast('Đổi mật khẩu thành công');
      form.reset();
    } catch (err) { toast(err.message, 'err'); }
    setBusy(false);
  };
  return (
    <form noValidate className="panel" onSubmit={onSubmit}>
      <h3>Đổi mật khẩu</h3>
      <div className="field"><label htmlFor="ac-cur">Mật khẩu hiện tại</label><input id="ac-cur" type="password" name="currentPassword" required autoComplete="current-password" /></div>
      <div className="field"><label htmlFor="ac-new">Mật khẩu mới</label><input id="ac-new" type="password" name="newPassword" minLength={6} required autoComplete="new-password" /></div>
      <button className="btn" disabled={busy}>Đổi mật khẩu</button>
    </form>
  );
}

function Addresses() {
  const [list, setList] = useState(null);
  const load = useCallback(() => {
    api('/addresses').then(({ data }) => setList(data)).catch((e) => toast(e.message, 'err'));
  }, []);
  useEffect(() => { load(); }, [load]);

  const setDefault = async (id) => {
    try { await api(`/addresses/${id}`, { method: 'PUT', body: { isDefault: true } }); load(); } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (id) => {
    if (!window.confirm('Xoá địa chỉ này?')) return;
    try { await api(`/addresses/${id}`, { method: 'DELETE' }); load(); } catch (e) { toast(e.message, 'err'); }
  };
  const add = async (e) => {
    e.preventDefault();
    if (!validateForm(e.currentTarget)) return;
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    body.isDefault = !!body.isDefault;
    try { await api('/addresses', { method: 'POST', body }); toast('Đã thêm địa chỉ'); form.reset(); load(); }
    catch (err) { toast(err.message, 'err'); }
  };

  return (
    <div className="panel">
      <h3>Sổ địa chỉ</h3>
      <div>
        {list && (list.length ? list.map((a) => (
          <div key={a._id} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 12, marginBottom: 10 }}>
            <b>{a.receiverName}</b> – {a.receiverPhone} {a.isDefault && <span className="tag">Mặc định</span>}<br />
            <span className="muted">{[a.detail, a.ward, a.province].filter(Boolean).join(', ')}</span>
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              {!a.isDefault && <button type="button" className="btn btn-outline btn-sm" onClick={() => setDefault(a._id)}>Đặt mặc định</button>}
              <button type="button" className="btn btn-outline btn-sm" onClick={() => remove(a._id)}>Xoá</button>
            </div>
          </div>
        )) : <p className="muted">Chưa có địa chỉ nào.</p>)}
      </div>
      <form noValidate onSubmit={add} style={{ marginTop: 16, borderTop: '1px dashed var(--line)', paddingTop: 16 }}>
        <h4>Thêm địa chỉ</h4>
        <div className="row">
          <div className="field"><label htmlFor="ad-name">Người nhận</label><input id="ad-name" name="receiverName" required autoComplete="name" /></div>
          <div className="field"><label htmlFor="ad-phone">SĐT</label><input id="ad-phone" name="receiverPhone" type="tel" required pattern="0[0-9]{9}" inputMode="tel" autoComplete="tel" title="10 số, bắt đầu bằng 0" /></div>
        </div>
        {/* Một ô địa chỉ như trang thanh toán; địa chỉ cũ có Tỉnh/Phường vẫn hiện đủ ở danh sách trên */}
        <div className="field"><label htmlFor="ad-detail">Địa chỉ giao hàng</label><input id="ad-detail" name="detail" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" /></div>
        <label style={{ fontWeight: 400 }}><input type="checkbox" name="isDefault" style={{ width: 'auto' }} /> Đặt làm mặc định</label>
        <button className="btn btn-sm" style={{ marginTop: 10 }}>Thêm địa chỉ</button>
      </form>
    </div>
  );
}

export default function Account() {
  useTitle('Tài khoản');
  return (
    <main className="container" style={{ paddingBottom: 56 }}>
      <h1 className="page-title">Tài khoản của tôi</h1>
      <div className="two-col account-cols">
        <div>
          <InfoForm />
          <PasswordForm />
        </div>
        <Addresses />
      </div>
    </main>
  );
}
