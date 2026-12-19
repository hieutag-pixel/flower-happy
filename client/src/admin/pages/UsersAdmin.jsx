// Người dùng: tìm, lọc vai trò, phân trang, khoá / mở khoá, xoá hẳn tài khoản khách
import { useCallback, useEffect, useState } from 'react';
import Pagination from '../../components/Pagination.jsx';
import { fmtDate } from '../../lib/format.js';
import { toast } from '../../lib/toast.js';
import { confirmDialog } from '../../lib/dialog.js';
import { adminApi } from '../adminAuth.js';
import { usePageReady } from '../ui.jsx';

export default function UsersAdmin() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [filters, setFilters] = useState({ q: '', role: '', page: 1 });
  const [res, setRes] = useState(null);
  usePageReady(res !== null);

  const load = useCallback(async (f) => {
    try { setRes(await adminApi(`/admin/users?${new URLSearchParams({ page: f.page, q: f.q, role: f.role })}`)); }
    catch (e) { toast(e.message, 'err'); setRes((r) => r || { data: [], pagination: null }); }
  }, []);
  useEffect(() => { load(filters); }, [filters, load]);

  const toggle = async (u) => {
    const ok = await confirmDialog(u.status
      ? { title: 'Khoá tài khoản', message: `Khoá tài khoản ${u.fullName} (${u.email})? Người này sẽ không đăng nhập được nữa.`, okText: 'Khoá', danger: true }
      : { title: 'Mở khoá tài khoản', message: `Mở khoá tài khoản ${u.fullName} (${u.email})?`, okText: 'Mở khoá' });
    if (!ok) return;
    try { const r = await adminApi(`/admin/users/${u._id}/status`, { method: 'PUT', body: {} }); toast(r.message); load(filters); }
    catch (e) { toast(e.message, 'err'); }
  };

  // Xoá hẳn: tài khoản cùng giỏ hàng, sổ địa chỉ, đơn hàng, đánh giá của khách. Không khôi phục được.
  const remove = async (u) => {
    const ok = await confirmDialog({
      title: 'Xoá tài khoản',
      message: `Xoá hẳn tài khoản ${u.fullName} (${u.email})?\nMọi đơn hàng, đánh giá, địa chỉ, giỏ hàng của khách này cũng bị xoá và không khôi phục được. Doanh thu trong thống kê sẽ giảm theo các đơn bị xoá.`,
      okText: 'Xoá hẳn', danger: true,
    });
    if (!ok) return;
    try { const r = await adminApi(`/admin/users/${u._id}`, { method: 'DELETE' }); toast(r.message); load(filters); }
    catch (e) { toast(e.message, 'err'); }
  };
  const search = () => setFilters({ q, role, page: 1 });

  return (
    <>
      <div className="bar">
        <input className="grow" placeholder="Tìm tên, email, SĐT" aria-label="Tìm người dùng" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()} />
        <select aria-label="Vai trò" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">Tất cả vai trò</option><option value="client">Khách hàng</option><option value="admin">Admin</option>
        </select>
        <button type="button" className="btn btn-sm" onClick={() => search()}>Tìm</button>
      </div>
      <div className="panel table-wrap">
        {res && (
          <table className="table">
            <tbody>
              <tr><th>Họ tên</th><th>Email</th><th>SĐT</th><th>Vai trò</th><th>Ngày tạo</th><th>Trạng thái</th><th></th></tr>
              {!res.data.length && (
                <tr><td colSpan={7} className="muted empty-row">
                  {filters.q || filters.role ? 'Không tìm thấy người dùng phù hợp.' : 'Chưa có người dùng'}
                </td></tr>
              )}
              {res.data.map((u) => (
                <tr key={u._id}>
                  <td><b>{u.fullName}</b></td><td>{u.email}</td><td>{u.phone || ''}</td><td>{u.role}</td><td>{fmtDate(u.createdAt)}</td>
                  <td>{u.status ? <span className="status completed">Hoạt động</span> : <span className="status cancelled">Đã khoá</span>}</td>
                  <td>
                    {u.role !== 'admin' && (
                        <>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => toggle(u)} aria-label={`${u.status ? 'Khoá' : 'Mở khoá'} tài khoản ${u.fullName}`}>{u.status ? 'Khoá' : 'Mở khoá'}</button>{' '}
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(u)} aria-label={`Xoá tài khoản ${u.fullName}`}>Xoá</button>
                        </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {res?.pagination && <Pagination page={res.pagination.page} totalPages={res.pagination.totalPages} onGo={(page) => setFilters((f) => ({ ...f, page }))} />}
    </>
  );
}
