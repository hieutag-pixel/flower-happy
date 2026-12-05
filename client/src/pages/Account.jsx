// Tài khoản: thông tin cá nhân, đổi mật khẩu, sổ địa chỉ
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { customerAuth } from '../lib/auth.js';
import { useTitle } from '../lib/hooks.js';
import { toast } from '../lib/toast.js';
import { validateForm, fieldError, passwordError, PASSWORD_HINT } from '../lib/formMessage.js';
import { confirmDialog } from '../lib/dialog.js';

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
    } catch (err) {
      if (/điện thoại/i.test(err.message)) fieldError(e.target, 'phone', err.message);
      else if (/họ tên/i.test(err.message)) fieldError(e.target, 'fullName', err.message);
      else toast(err.message, 'err');
    }
    setBusy(false);
  };
  return (
    <form noValidate className="panel" style={{ marginBottom: 22 }} onSubmit={onSubmit} key={me?._id || 'loading'}>
      <h3>Thông tin cá nhân</h3>
      <div className="field"><label htmlFor="ac-email">Email</label><input id="ac-email" name="email" disabled defaultValue={me?.email || ''} /></div>
      <div className="field"><label htmlFor="ac-name">Họ tên</label><input id="ac-name" name="fullName" required autoComplete="name" defaultValue={me?.fullName || ''} /></div>
      <div className="field"><label htmlFor="ac-phone">Số điện thoại</label><input id="ac-phone" name="phone" type="tel" inputMode="tel" pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" autoComplete="tel" defaultValue={me?.phone || ''} /></div>
      <button className="btn" disabled={busy || !me}>Lưu thay đổi</button>
    </form>
  );
}

function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const body = Object.fromEntries(new FormData(form));
    if (passwordError(body.newPassword)) return fieldError(form, 'newPassword', passwordError(body.newPassword));
    if (body.newPassword === body.currentPassword) return fieldError(form, 'newPassword', 'Mật khẩu mới phải khác mật khẩu hiện tại');
    setBusy(true);
    try {
      await api('/auth/password', { method: 'PUT', body });
      toast('Đổi mật khẩu thành công');
      form.reset();
    } catch (err) {
      fieldError(form, /hiện tại/i.test(err.message) ? 'currentPassword' : 'newPassword', err.message);
    }
    setBusy(false);
  };
  return (
    <form noValidate className="panel" onSubmit={onSubmit}>
      <h3>Đổi mật khẩu</h3>
      <div className="field"><label htmlFor="ac-cur">Mật khẩu hiện tại</label><input id="ac-cur" type="password" name="currentPassword" required autoComplete="current-password" /></div>
      <div className="field"><label htmlFor="ac-new">Mật khẩu mới</label><input id="ac-new" type="password" name="newPassword" minLength={8} required autoComplete="new-password" aria-describedby="ac-new-hint" /><small id="ac-new-hint" className="muted">{PASSWORD_HINT}</small></div>
      <button className="btn" disabled={busy}>Đổi mật khẩu</button>
    </form>
  );
}

// So sánh địa chỉ không phân biệt hoa/thường và khoảng trắng thừa (để chặn lưu trùng)
const norm = (v) => String(v || '').toLowerCase().replace(/\s+/g, ' ').trim();
const sameAddress = (a, b) => norm(a.receiverName) === norm(b.receiverName) && norm(a.receiverPhone) === norm(b.receiverPhone) && norm(a.detail) === norm(b.detail);

function Addresses() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // địa chỉ đang sửa (null = đang thêm mới)
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    api('/addresses').then(({ data }) => setList(data)).catch((e) => toast(e.message, 'err'));
  }, []);
  useEffect(() => { load(); }, [load]);

  const setDefault = async (id) => {
    try { await api(`/addresses/${id}`, { method: 'PUT', body: { isDefault: true } }); toast('Đã đặt làm địa chỉ mặc định'); load(); } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (a) => {
    const ok = await confirmDialog({ title: 'Xoá địa chỉ', message: `Xoá địa chỉ của ${a.receiverName}?\n${a.detail}`, okText: 'Xoá', danger: true });
    if (!ok) return;
    try {
      await api(`/addresses/${a._id}`, { method: 'DELETE' });
      if (editing?._id === a._id) setEditing(null);
      toast('Đã xoá địa chỉ');
      load();
    } catch (e) { toast(e.message, 'err'); }
  };
  const startEdit = (a) => {
    setEditing(a);
    setTimeout(() => document.getElementById('ad-name')?.focus(), 0);
  };
  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const body = Object.fromEntries(new FormData(form));
    // Chỉ gửi isDefault khi tích chọn: sửa địa chỉ mặc định (ô tích bị ẩn) không làm mất mặc định
    if (body.isDefault) body.isDefault = true; else delete body.isDefault;
    // Địa chỉ cũ có Tỉnh/Phường riêng: ô địa chỉ đã gộp đủ nên xoá hai trường cũ để khỏi lặp
    if (editing) { body.ward = ''; body.province = ''; }
    if ((list || []).some((a) => a._id !== editing?._id && sameAddress(a, body)))
      return fieldError(form, 'detail', 'Địa chỉ này đã có trong sổ địa chỉ');
    setBusy(true);
    try {
      if (editing) {
        await api(`/addresses/${editing._id}`, { method: 'PUT', body });
        toast('Đã cập nhật địa chỉ');
        setEditing(null);
      } else {
        await api('/addresses', { method: 'POST', body });
        toast('Đã thêm địa chỉ');
        form.reset();
      }
      load();
    } catch (err) {
      if (/điện thoại|SĐT/i.test(err.message)) fieldError(form, 'receiverPhone', err.message);
      else if (/đã có/i.test(err.message)) fieldError(form, 'detail', err.message);
      else toast(err.message, 'err');
    }
    setBusy(false);
  };

  return (
    <div className="panel">
      <h3>Sổ địa chỉ</h3>
      <div>
        {list && (list.length ? list.map((a) => (
          <div key={a._id} className={`addr-card${editing?._id === a._id ? ' editing' : ''}`}>
            <b>{a.receiverName}</b> – {a.receiverPhone} {a.isDefault && <span className="tag">Mặc định</span>}<br />
            <span className="muted">{[a.detail, a.ward, a.province].filter(Boolean).join(', ')}</span>
            <div className="addr-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(a)} aria-label={`Sửa địa chỉ của ${a.receiverName}`}>Sửa</button>
              {!a.isDefault && <button type="button" className="btn btn-outline btn-sm" onClick={() => setDefault(a._id)}>Đặt mặc định</button>}
              <button type="button" className="btn btn-outline btn-sm" onClick={() => remove(a)} aria-label={`Xoá địa chỉ của ${a.receiverName}`}>Xoá</button>
            </div>
          </div>
        )) : <p className="muted">Chưa có địa chỉ nào.</p>)}
      </div>
      {/* key đổi khi chuyển giữa thêm mới / sửa để form nạp lại giá trị */}
      <form noValidate onSubmit={submit} key={editing?._id || 'new'} style={{ marginTop: 16, borderTop: '1px dashed var(--line)', paddingTop: 16 }}>
        <h4>{editing ? 'Sửa địa chỉ' : 'Thêm địa chỉ'}</h4>
        <div className="row">
          <div className="field"><label htmlFor="ad-name">Người nhận</label><input id="ad-name" name="receiverName" required autoComplete="name" defaultValue={editing?.receiverName || ''} /></div>
          <div className="field"><label htmlFor="ad-phone">SĐT</label><input id="ad-phone" name="receiverPhone" type="tel" required pattern="0[0-9]{9}" inputMode="tel" autoComplete="tel" title="10 số, bắt đầu bằng 0" defaultValue={editing?.receiverPhone || ''} /></div>
        </div>
        {/* Một ô địa chỉ như trang thanh toán; địa chỉ cũ có Tỉnh/Phường vẫn hiện đủ ở danh sách trên */}
        <div className="field"><label htmlFor="ad-detail">Địa chỉ giao hàng</label><input id="ad-detail" name="detail" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" defaultValue={editing ? [editing.detail, editing.ward, editing.province].filter(Boolean).join(', ') : ''} /></div>
        {!editing?.isDefault && <label className="check-label"><input type="checkbox" name="isDefault" /> Đặt làm mặc định</label>}
        <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-sm" disabled={busy}>{editing ? 'Lưu địa chỉ' : 'Thêm địa chỉ'}</button>
          {editing && <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(null)}>Huỷ sửa</button>}
        </div>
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
