// Quản lý sản phẩm: tìm, lọc hiển thị/ẩn, thêm/sửa (ảnh, loại, thành phần hoa Min–Max), ẩn hiện, xoá mềm
import { useCallback, useEffect, useState } from 'react';
import Icon from '../../components/Icon.jsx';
import Pagination from '../../components/Pagination.jsx';
import { money } from '../../lib/format.js';
import { toast } from '../../lib/toast.js';
import { confirmDialog } from '../../lib/dialog.js';
import { adminApi, uploadImage } from '../adminAuth.js';
import { Check, Field, Modal, Shown, usePageReady } from '../ui.jsx';

let rowSeq = 0;
const newRow = (c = {}) => {
  const stems = c.stems || 1;
  return {
    key: ++rowSeq,
    flowerType: c.flowerType?._id || c.flowerType || '',
    stems,
    minStems: c.minStems ?? 1,
    maxStems: c.maxStems ?? stems * 2,
    adjustable: !!c.adjustable,
  };
};

// Form thêm/sửa sản phẩm. Ảnh và thành phần là danh sách đổi được nên giữ trong state,
// gửi đi qua các ô ẩn / ô có tên lặp lại (img, cf, cs, cmin, cmax, cw) để hộp thoại đọc bằng FormData.
function ProductForm({ p, cats, flowers }) {
  const [images, setImages] = useState(p.images.map((i) => i.url));
  // Vị trí ảnh chính (ảnh đại diện của sản phẩm). Sản phẩm cũ chưa đánh dấu thì là ảnh đầu
  const [main, setMain] = useState(() => Math.max(p.images.findIndex((i) => i.isMain), 0));
  const removeImage = (k) => {
    setImages((l) => l.filter((_, i) => i !== k));
    setMain((m) => (k === m ? 0 : k < m ? m - 1 : m));
  };
  const [url, setUrl] = useState('');
  const [rows, setRows] = useState(p.components.map(newRow));
  const catIds = p.categories.map((c) => c._id || c);

  const addUrl = () => { const u = url.trim(); if (u) { setImages((l) => [...l, u]); setUrl(''); } };
  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { const u = await uploadImage(file); setImages((l) => [...l, u]); toast('Đã tải ảnh lên'); }
    catch (err) { toast(err.message, 'err'); }
  };

  return (
    <>
      <Field label="Tên sản phẩm *" name="name" defaultValue={p.name || ''} required />
      <div className="row">
        <Field label="Giá gốc *" name="originalPrice" type="number" min="1000" max="1000000000" required defaultValue={p.originalPrice ?? ''} />
        <Field label="Giá khuyến mãi (bỏ trống nếu không giảm)" name="salePrice" type="number" min="0" defaultValue={p.salePrice ?? ''} />
      </div>
      <div className="row">
        <Field label="Tồn kho" name="stock" type="number" min="0" step="1" defaultValue={p.stock ?? 0} />
        <div className="field"><label>Trạng thái</label><Check name="status" label="Hiển thị trên web" defaultChecked={p.status} /></div>
      </div>
      <Field label="Mô tả" id="pf-desc"><textarea id="pf-desc" name="description" rows="3" defaultValue={p.description || ''} /></Field>
      <div className="field">
        <label>Loại sản phẩm</label>
        <div className="checks">
          {cats.map((c) => <label key={c._id}><input type="checkbox" name="cat" value={c._id} defaultChecked={catIds.includes(c._id)} />{c.name}</label>)}
        </div>
      </div>
      <div className="field">
        <label htmlFor="pf-url">Ảnh (bấm "Đặt làm ảnh chính" để chọn ảnh đại diện)</label>
        <div className="img-list">
          {images.map((u, i) => (
            <div key={u + i} className={i === main ? 'is-main' : ''}>
              <img src={u} alt="" />
              <input type="hidden" name="img" value={u} />
              <button type="button" aria-label="Bỏ ảnh" onClick={() => removeImage(i)}>×</button>
              {i === main
                ? <span className="img-main-tag">Ảnh chính</span>
                : <button type="button" className="img-main-btn" onClick={() => setMain(i)}>Đặt làm ảnh chính</button>}
            </div>
          ))}
        </div>
        <input type="hidden" name="imgMain" value={main} />
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="pf-url" placeholder="Dán đường dẫn ảnh, ví dụ /images/products/kisses-1.jpg" value={url} onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} />
          <button type="button" className="btn btn-outline btn-sm" onClick={addUrl}>Thêm</button>
        </div>
        <input type="file" accept="image/*" style={{ marginTop: 8 }} onChange={onFile} aria-label="Tải ảnh lên" />
      </div>
      <div className="field">
        <label>Thành phần</label>
        <div className="comp-row comp-head"><span>Loại hoa</span><span>Số cành</span><span>Min cành</span><span>Max cành</span><span>Tăng giảm</span><span></span></div>
        <div>
          {rows.map((r) => (
            <div className="comp-row" key={r.key}>
              <select name="cf" defaultValue={r.flowerType || flowers[0]?._id} aria-label="Loại hoa">
                {flowers.map((f) => <option key={f._id} value={f._id}>{f.name}{f.pricePerStem ? ` (${money(f.pricePerStem)}/cành)` : ''}</option>)}
              </select>
              <input name="cs" type="number" min="0" defaultValue={r.stems} title="Số cành mặc định" aria-label="Số cành mặc định" />
              <input name="cmin" type="number" min="0" defaultValue={r.minStems} title="Số cành tối thiểu" aria-label="Số cành tối thiểu" />
              <input name="cmax" type="number" min="0" defaultValue={r.maxStems} title="Số cành tối đa" aria-label="Số cành tối đa" />
              <select name="cw" defaultValue={r.adjustable ? '1' : '0'} aria-label="Tăng giảm"><option value="0">Cố định</option><option value="1">Cho tăng giảm</option></select>
              <button type="button" className="btn btn-outline btn-sm" aria-label="Xoá dòng" onClick={() => setRows((l) => l.filter((x) => x.key !== r.key))}>×</button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setRows((l) => [...l, newRow()])}><Icon name="plus" />Thêm thành phần</button>
        <div className="hint">Khách được tăng/giảm số cành trong khoảng Min – Max nếu chọn "Cho tăng giảm". Tiền chênh lệch = số cành thay đổi × giá mỗi cành của loại hoa.</div>
      </div>
    </>
  );
}

export default function ProductsAdmin() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [filters, setFilters] = useState({ q: '', status: 'all', page: 1 });
  const [res, setRes] = useState(null);
  const [modal, setModal] = useState(null);
  usePageReady(res !== null);

  const load = useCallback(async (f) => {
    const p = new URLSearchParams({ page: f.page, limit: 10, q: f.q, status: f.status });
    try { setRes(await adminApi(`/products?${p}`)); }
    catch (e) { toast(e.message, 'err'); setRes((r) => r || { data: [], pagination: null }); }
  }, []);
  useEffect(() => { load(filters); }, [filters, load]);
  const reload = () => load(filters);

  const toggle = async (x) => {
    if (x.status && !(await confirmDialog({ title: 'Ẩn sản phẩm', message: `Ẩn "${x.name}"? Khách sẽ không thấy sản phẩm này (bật lại được bất cứ lúc nào).`, okText: 'Ẩn' }))) return;
    try { await adminApi(`/products/${x._id}`, { method: 'PUT', body: { status: !x.status } }); reload(); } catch (e) { toast(e.message, 'err'); }
  };
  const remove = async (x) => {
    if (!(await confirmDialog({ title: 'Xoá sản phẩm', message: `Xoá "${x.name}"? Sản phẩm bị ẩn khỏi trang khách, dữ liệu đơn hàng cũ vẫn giữ nguyên.`, okText: 'Xoá', danger: true }))) return;
    try { await adminApi(`/products/${x._id}`, { method: 'DELETE' }); toast('Đã xoá sản phẩm'); reload(); } catch (e) { toast(e.message, 'err'); }
  };

  const openForm = async (id) => {
    try {
      const [cats, flowers] = await Promise.all([adminApi('/categories?limit=100').then((r) => r.data), adminApi('/flower-types?limit=100').then((r) => r.data)]);
      const p = id ? (await adminApi(`/products/${id}`)).data : { images: [], components: [], categories: [], status: true };
      setModal({
        title: id ? 'Sửa sản phẩm' : 'Thêm sản phẩm',
        body: <ProductForm key={id || `new${Date.now()}`} p={p} cats={cats} flowers={flowers} />,
        onSubmit: async (f) => {
          const n = (k) => f.getAll(k);
          const comps = n('cf').map((flowerType, i) => ({
            flowerType,
            stems: Number(n('cs')[i]),
            minStems: Number(n('cmin')[i]),
            maxStems: Number(n('cmax')[i]),
            adjustable: n('cw')[i] === '1',
          }));
          const bad = comps.find((c) => c.adjustable && (c.minStems > c.stems || c.stems > c.maxStems));
          if (bad) throw new Error('Số cành mặc định phải nằm trong khoảng Min – Max cành');
          // Ảnh kèm cờ ảnh chính. Ảnh đại diện không gửi riêng: máy chủ lấy ảnh chính
          const mainIdx = Number(f.get('imgMain')) || 0;
          const images = n('img').map((u, i) => ({ url: u, isMain: i === mainIdx }));
          const body = {
            name: f.get('name'), originalPrice: Number(f.get('originalPrice')), salePrice: f.get('salePrice') ? Number(f.get('salePrice')) : null,
            stock: Number(f.get('stock')), status: !!f.get('status'), description: f.get('description'),
            categories: n('cat'), images, components: comps,
          };
          await adminApi(id ? `/products/${id}` : '/products', { method: id ? 'PUT' : 'POST', body });
          toast(id ? 'Đã cập nhật sản phẩm' : 'Đã thêm sản phẩm');
          reload();
        },
      });
    } catch (e) { toast(e.message, 'err'); }
  };

  return (
    <>
      <div className="bar">
        <input className="grow" placeholder="Tìm tên sản phẩm" aria-label="Tìm sản phẩm" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && setFilters({ q, status, page: 1 })} />
        <select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">Tất cả</option><option value="active">Đang hiển thị</option><option value="hidden">Đang ẩn</option>
        </select>
        <button type="button" className="btn btn-sm" onClick={() => setFilters({ q, status, page: 1 })}>Lọc</button>
        <button type="button" className="btn btn-sm" onClick={() => openForm()}><Icon name="plus" />Thêm sản phẩm</button>
      </div>
      <div className="panel table-wrap">
        {res && (
          <table className="table">
            <tbody>
              <tr><th></th><th>Tên</th><th>Giá gốc</th><th>Giá KM</th><th>Tồn</th><th>Đã bán</th><th>Trạng thái</th><th></th></tr>
              {res.data.length ? res.data.map((x) => (
                <tr key={x._id}>
                  <td><img src={x.thumbnail} alt="" /></td>
                  <td><b>{x.name}</b><br /><small className="muted">{x.categories.map((c) => c.name).join(', ')}</small></td>
                  <td>{money(x.originalPrice)}</td><td>{x.salePrice != null ? money(x.salePrice) : '—'}</td><td>{x.stock}</td><td>{x.sold}</td>
                  <td className="switch" title="Bấm để ẩn/hiện">
                    <button type="button" onClick={() => toggle(x)} aria-label={x.status ? `Ẩn ${x.name}` : `Hiện ${x.name}`} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
                      <Shown on={x.status} />
                    </button>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => openForm(x._id)} aria-label={`Sửa ${x.name}`}>Sửa</button>{' '}
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => remove(x)} aria-label={`Xoá ${x.name}`}>Xoá</button>
                  </td>
                </tr>
              )) : <tr><td colSpan="8" className="muted">Không có sản phẩm</td></tr>}
            </tbody>
          </table>
        )}
      </div>
      {res?.pagination && <Pagination page={res.pagination.page} totalPages={res.pagination.totalPages} onGo={(page) => setFilters((f) => ({ ...f, page }))} />}
      <Modal modal={modal} onClose={() => setModal(null)} />
    </>
  );
}
