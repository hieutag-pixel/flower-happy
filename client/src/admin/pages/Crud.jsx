// Trang danh sách + thêm/sửa/xoá dùng chung cho Loại sản phẩm, Loại hoa, Màu sắc, Mã giảm giá, Bài viết.
// columns: [[tiêu đề cột, (dòng) => nội dung]]; Form: component nhận { row } vẽ các ô nhập;
// toBody(formData) -> dữ liệu gửi lên API.
import { useCallback, useEffect, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import { toast } from '../../lib/toast.js';
import { confirmDialog } from '../../lib/dialog.js';
import { adminApi } from '../adminAuth.js';
import { Modal, usePageReady } from '../ui.jsx';

export default function Crud({ endpoint, columns, Form, toBody, canDelete = true, searchPlaceholder = 'Tìm kiếm' }) {
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({ q: '', page: 1 });
  const [res, setRes] = useState(null);
  const [modal, setModal] = useState(null);
  usePageReady(res !== null);

  const load = useCallback(async (f) => {
    try { setRes(await adminApi(`${endpoint}?${new URLSearchParams({ page: f.page, limit: 15, q: f.q })}`)); }
    catch (e) { toast(e.message, 'err'); setRes((r) => r || { data: [], pagination: null }); }
  }, [endpoint]);
  useEffect(() => { load(filters); }, [filters, load]);

  const open = (row) => setModal({
    title: row ? 'Sửa' : 'Thêm mới',
    body: <Form key={row?._id || `new${Date.now()}`} row={row || {}} />,
    onSubmit: async (f) => {
      await adminApi(row ? `${endpoint}/${row._id}` : endpoint, { method: row ? 'PUT' : 'POST', body: toBody(f) });
      toast('Đã lưu');
      load(filters);
    },
  });
  const remove = async (row) => {
    if (!(await confirmDialog({ title: 'Xoá', message: 'Bạn chắc chắn muốn xoá mục này?', okText: 'Xoá', danger: true }))) return;
    try { const r = await adminApi(`${endpoint}/${row._id}`, { method: 'DELETE' }); toast(r.message); load(filters); }
    catch (e) { toast(e.message, 'err'); }
  };

  return (
    <>
      <div className="bar">
        <input className="grow" placeholder={searchPlaceholder} aria-label={searchPlaceholder} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && setFilters({ q, page: 1 })} />
        <button type="button" className="btn btn-sm" onClick={() => setFilters({ q, page: 1 })}>Tìm</button>
        <button type="button" className="btn btn-sm" onClick={() => open()}><Icon name="plus" />Thêm mới</button>
      </div>
      <div className="panel table-wrap">
        {res && (
          <table className="table">
            <tbody>
              <tr>{columns.map(([h], i) => <th key={i}>{h}</th>)}<th></th></tr>
              {res.data.length ? res.data.map((r) => (
                <tr key={r._id}>
                  {columns.map(([, cell], i) => <td key={i}>{cell(r)}</td>)}
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => open(r)}>Sửa</button>{' '}
                    {canDelete && <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(r)}>Xoá</button>}
                  </td>
                </tr>
              )) : <tr><td className="muted">Chưa có dữ liệu</td></tr>}
            </tbody>
          </table>
        )}
      </div>
      {res?.pagination && <Pagination page={res.pagination.page} totalPages={res.pagination.totalPages} onGo={(page) => setFilters((f) => ({ ...f, page }))} />}
      <Modal modal={modal} onClose={() => setModal(null)} />
    </>
  );
}
