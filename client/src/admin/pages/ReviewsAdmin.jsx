// Đánh giá của khách: lọc theo số sao / trạng thái, tìm theo nội dung, ẩn/hiện hoặc xoá đánh giá vi phạm
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/Pagination.jsx';
import { confirmDialog } from '../../lib/dialog.js';
import { fmtDateTime, stars } from '../../lib/format.js';
import { toast } from '../../lib/toast.js';
import { PATHS } from '../../paths.js';
import { adminApi } from '../adminAuth.js';
import { usePageReady } from '../ui.jsx';

export default function ReviewsAdmin() {
  const [q, setQ] = useState('');
  const [rating, setRating] = useState('');
  const [status, setStatus] = useState('');
  const [filters, setFilters] = useState({ q: '', rating: '', status: '', page: 1 });
  const [res, setRes] = useState(null);
  usePageReady(res !== null);

  const load = useCallback(async (f) => {
    try { setRes(await adminApi(`/admin/reviews?${new URLSearchParams(f)}`)); }
    catch (e) { toast(e.message, 'err'); setRes((r) => r || { data: [], pagination: null }); }
  }, []);
  useEffect(() => { load(filters); }, [filters, load]);
  const search = () => setFilters({ q, rating, status, page: 1 });

  const toggle = async (r) => {
    try { const x = await adminApi(`/admin/reviews/${r._id}/status`, { method: 'PUT', body: {} }); toast(x.message); load(filters); }
    catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (r) => {
    const ok = await confirmDialog({
      title: 'Xoá đánh giá',
      message: `Xoá hẳn đánh giá ${r.rating} sao của ${r.user?.fullName || 'khách'} cho "${r.product?.name || ''}"? Không khôi phục được. Muốn tạm giấu thì dùng "Ẩn".`,
      okText: 'Xoá', danger: true,
    });
    if (!ok) return;
    try { const x = await adminApi(`/admin/reviews/${r._id}`, { method: 'DELETE' }); toast(x.message); load(filters); }
    catch (e) { toast(e.message, 'err'); }
  };

  return (
    <>
      <div className="bar">
        <input className="grow" placeholder="Tìm trong nội dung đánh giá" aria-label="Tìm đánh giá" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && search()} />
        <select aria-label="Số sao" value={rating} onChange={(e) => setRating(e.target.value)}>
          <option value="">Tất cả số sao</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} sao</option>)}
        </select>
        <select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Tất cả</option><option value="shown">Đang hiện</option><option value="hidden">Đã ẩn</option>
        </select>
        <button type="button" className="btn btn-sm" onClick={search}>Tìm</button>
      </div>
      <div className="panel table-wrap">
        {res && (res.data.length ? (
          <table className="table">
            <tbody>
              <tr><th>Sản phẩm</th><th>Khách</th><th>Số sao</th><th>Nội dung</th><th>Cập nhật</th><th>Trạng thái</th><th></th></tr>
              {res.data.map((r) => (
                <tr key={r._id}>
                  <td>{r.product ? <Link to={PATHS.product(r.product.slug)} target="_blank">{r.product.name}</Link> : <i className="muted">Sản phẩm đã xoá</i>}</td>
                  <td>{r.user?.fullName || '—'}<br /><span className="muted" style={{ fontSize: 13 }}>{r.user?.email}</span></td>
                  <td><span className="stars" aria-label={`${r.rating} sao`}>{stars(r.rating)}</span></td>
                  <td style={{ maxWidth: 320 }}>{r.comment || <i className="muted">(không có nội dung)</i>}</td>
                  <td>{fmtDateTime(r.updatedAt)}</td>
                  <td>{r.status ? <span className="status completed">Đang hiện</span> : <span className="status cancelled">Đã ẩn</span>}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => toggle(r)}>{r.status ? 'Ẩn' : 'Hiện'}</button>{' '}
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => remove(r)}>Xoá</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="empty">Không có đánh giá nào.</div>)}
      </div>
      {res?.pagination && <Pagination page={res.pagination.page} totalPages={res.pagination.totalPages} onGo={(page) => setFilters((f) => ({ ...f, page }))} />}
    </>
  );
}
