// Các mục quản trị dạng danh sách: Loại sản phẩm, Hoa, Loại hoa, Màu sắc, Mã giảm giá, Bài viết
import { useEffect, useState } from 'react';
import { fmtDate, money } from '../../lib/format.js';
import { toast } from '../../lib/toast.js';
import { adminApi, uploadImage } from '../adminAuth.js';
import { Check, Field, Shown, toDateInput } from '../ui.jsx';
import Crud from './Crud.jsx';

// Ô đường dẫn ảnh + ảnh xem trước + nút tải ảnh lên
function ImageInput({ name, label, value, placeholder, previewStyle }) {
  const [url, setUrl] = useState(value || '');
  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { setUrl(await uploadImage(file)); toast('Đã tải ảnh lên'); } catch (err) { toast(err.message, 'err'); }
  };
  const id = `img-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        {url.trim() && <img src={url.trim()} alt="" style={previewStyle} />}
        <input id={id} name={name} value={url} placeholder={placeholder} onChange={(e) => setUrl(e.target.value)} />
      </div>
      <input type="file" accept="image/*" style={{ marginTop: 8 }} onChange={onFile} aria-label="Tải ảnh lên" />
    </div>
  );
}

// ---------- Loại sản phẩm (thẻ Dịp tặng / Kiểu dáng) ----------
function CategoryForm({ row: r }) {
  const [type, setType] = useState(r.type === 'style' ? 'style' : 'occasion');
  return (
    <>
      <Field label="Tên thẻ *" name="name" defaultValue={r.name || ''} required />
      <Field label="Loại thẻ" id="cat-type">
        <select id="cat-type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="occasion">Dịp tặng</option><option value="style">Kiểu dáng</option>
        </select>
      </Field>
      <div className={type === 'style' ? '' : 'hidden'}>
        <Field label="Phí kiểu dáng (đ) – giấy gói, giỏ, bình, hộp" name="basePrice" type="number" min="0" step="1000" defaultValue={r.basePrice ?? 0} />
        <Field label="Mô tả ngắn (hiện ở trang Đặt hoa theo yêu cầu)" name="description" maxLength={120} defaultValue={r.description || ''} />
        <ImageInput name="image" label="Ảnh minh hoạ kiểu dáng (khách thấy sẵn khi chọn kiểu)" value={r.image} placeholder="/images/products/may-hong-nhe-nhang-1.jpg"
          previewStyle={{ width: 72, height: 54, objectFit: 'cover', borderRadius: 8 }} />
      </div>
      <Check name="status" label="Hiển thị" defaultChecked={r.status !== false} />
    </>
  );
}
export const CategoriesAdmin = () => (
  <Crud
    endpoint="/categories"
    columns={[
      ['Tên thẻ', (r) => <>{r.type === 'style' && r.image && <img src={r.image} alt="" style={{ width: 40, height: 30, objectFit: 'cover', borderRadius: 6, verticalAlign: 'middle', marginRight: 8 }} />}<b>{r.name}</b></>],
      ['Slug', (r) => r.slug],
      ['Loại thẻ', (r) => (r.type === 'occasion' ? 'Dịp tặng' : 'Kiểu dáng')],
      ['Phí kiểu dáng', (r) => (r.type === 'style' ? money(r.basePrice) : '—')],
      ['Trạng thái', (r) => <Shown on={r.status} />],
    ]}
    Form={CategoryForm}
    toBody={(f) => ({
      name: f.get('name'), type: f.get('type'), status: !!f.get('status'),
      basePrice: f.get('type') === 'style' ? Number(f.get('basePrice') || 0) : 0, description: f.get('description') || '',
      image: f.get('type') === 'style' ? (f.get('image') || '').trim() : '',
    })}
  />
);

// ---------- Hoa: tên giống hoa (Hoa hồng, Cúc tana...), mỗi hoa có thể có nhiều loại theo màu ----------
function BaseFlowerForm({ row: r }) {
  return (
    <>
      <Field label="Tên hoa *" name="name" defaultValue={r.name || ''} maxLength={60} required placeholder="VD: Hoa hồng" />
      <Check name="status" label="Đang sử dụng" defaultChecked={r.status !== false} />
      <p className="hint">Chỉ ghi tên hoa, không ghi màu. Màu chọn ở mục Loại hoa: Hoa hồng + Đỏ thành loại "Hoa hồng đỏ". Đổi tên hoa thì tên các loại hoa của nó đổi theo.</p>
    </>
  );
}
export const BaseFlowersAdmin = () => (
  <Crud
    endpoint="/flowers"
    columns={[['Tên hoa', (r) => <b>{r.name}</b>], ['Trạng thái', (r) => <Shown on={r.status} />]]}
    Form={BaseFlowerForm}
    toBody={(f) => ({ name: f.get('name'), status: !!f.get('status') })}
    searchPlaceholder="Tìm tên hoa"
  />
);

// ---------- Loại hoa = hoa + màu. Tên hiển thị máy chủ tự ghép ----------
function FlowerForm({ row: r }) {
  const [colors, setColors] = useState([]);
  const [bases, setBases] = useState(null);
  const [base, setBase] = useState(r.flower?._id || r.flower || '');
  const [color, setColor] = useState(r.color?._id || r.color || '');
  useEffect(() => {
    let alive = true;
    adminApi('/colors?limit=100').then((x) => alive && setColors(x.data)).catch(() => {});
    adminApi('/flowers?limit=100').then((x) => alive && setBases(x.data)).catch(() => alive && setBases([]));
    return () => { alive = false; };
  }, []);
  const baseName = bases?.find((b) => b._id === base)?.name || '';
  const colorName = colors.find((c) => c._id === color)?.name || '';
  const preview = baseName && colorName ? `${baseName} ${colorName.toLowerCase()}` : '';
  return (
    <>
      <div className="row">
        <Field label="Hoa *" id="ft-flower">
          <select id="ft-flower" name="flower" value={base} onChange={(e) => setBase(e.target.value)} required>
            <option value="">-- Chọn hoa --</option>
            {(bases || []).map((b) => <option key={b._id} value={b._id}>{b.name}{b.status === false ? ' (đang ẩn)' : ''}</option>)}
          </select>
        </Field>
        <Field label="Màu sắc *" id="ft-color">
          <select id="ft-color" name="color" value={color} onChange={(e) => setColor(e.target.value)} required>
            <option value="">-- Chọn màu --</option>
            {colors.map((c) => <option key={c._id} value={c._id}>{c.name}{c.status === false ? ' (đang ẩn)' : ''}</option>)}
          </select>
        </Field>
      </div>
      <p className="hint" style={{ marginTop: -4 }}>
        {preview ? <>Tên khách thấy: <b>{preview}</b></> : 'Chọn hoa và màu để xem tên khách thấy.'}{' '}
        Thiếu hoa hoặc màu thì thêm ở mục Hoa, mục Màu sắc trước.
      </p>
      <div className="row">
        <Field label="Giá mỗi cành (đ)" name="pricePerStem" type="number" min="0" step="1000" defaultValue={r.pricePerStem ?? 0} />
        <Field label="Số cành tồn (đơn đặt theo yêu cầu trừ vào đây, huỷ đơn cộng lại)" name="stemStock" type="number" min="0" step="1" defaultValue={r.stemStock ?? 0} />
      </div>
      <ImageInput name="image" label="Ảnh loại hoa (hiện ở trang Đặt hoa theo yêu cầu)" value={r.image} placeholder="/images/flowers/hoa-hong-do.jpg"
        previewStyle={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10 }} />
      <Check name="status" label="Đang sử dụng" defaultChecked={r.status !== false} />
    </>
  );
}
export const FlowersAdmin = () => (
  <Crud
    endpoint="/flower-types"
    columns={[
      ['Loại hoa', (r) => <>{r.image && <img src={r.image} alt="" style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 8, verticalAlign: 'middle', marginRight: 8 }} />}<b>{r.name}</b></>],
      ['Hoa', (r) => r.flower?.name || <span className="status cancelled">Chưa gắn hoa</span>],
      ['Màu sắc', (r) => (r.color?.name ? <><Dot hex={r.color.hex} />{r.color.name}</> : '')],
      ['Giá mỗi cành', (r) => money(r.pricePerStem)],
      ['Cành tồn', (r) => (r.stemStock ? r.stemStock : <span className="status cancelled">Hết</span>)],
      ['Trạng thái', (r) => <Shown on={r.status} />],
    ]}
    Form={FlowerForm}
    toBody={(f) => ({ flower: f.get('flower') || '', color: f.get('color') || '', pricePerStem: Number(f.get('pricePerStem') || 0), stemStock: Number(f.get('stemStock') || 0), image: (f.get('image') || '').trim(), status: !!f.get('status') })}
    searchPlaceholder="Tìm loại hoa"
  />
);

// ---------- Màu sắc: màu của loại hoa, hiện thành chấm màu ở trang Đặt hoa theo yêu cầu ----------
const Dot = ({ hex }) => (
  <span style={{ display: 'inline-block', width: 22, height: 22, borderRadius: '50%', background: hex || '#c9b8a8', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.15)', verticalAlign: 'middle', marginRight: 8 }} />
);
function ColorForm({ row: r }) {
  const [hex, setHex] = useState(r.hex || '#c9b8a8');
  return (
    <>
      <Field label="Tên màu *" name="name" defaultValue={r.name || ''} required />
      <div className="field">
        <label htmlFor="hexText">Màu chấm tròn khách thấy</label>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <input type="color" aria-label="Chọn màu" value={/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#c9b8a8'} onChange={(e) => setHex(e.target.value)} style={{ width: 56, height: 40, padding: 2 }} />
          <input name="hex" id="hexText" value={hex} onChange={(e) => setHex(e.target.value)} pattern="#[0-9a-fA-F]{6}" required />
        </div>
      </div>
      <Check name="status" label="Đang sử dụng" defaultChecked={r.status !== false} />
      <p className="hint">Màu này hiện thành chấm tròn cạnh loại hoa ở trang Đặt hoa theo yêu cầu. Loại hoa chọn màu từ danh sách này; đổi tên màu thì tên các loại hoa dùng màu đó đổi theo.</p>
    </>
  );
}
export const ColorsAdmin = () => (
  <Crud
    endpoint="/colors"
    columns={[['Tên màu', (r) => <><Dot hex={r.hex} /><b>{r.name}</b></>], ['Mã màu', (r) => r.hex || ''], ['Trạng thái', (r) => <Shown on={r.status} />]]}
    Form={ColorForm}
    toBody={(f) => ({ name: f.get('name'), hex: (f.get('hex') || '').trim().toLowerCase(), status: !!f.get('status') })}
  />
);

// ---------- Mã giảm giá (use case: chỉ Thêm, Sửa) ----------
// Bỏ dấu tiếng Việt để tìm "nguyen" ra "Nguyễn"
const plain = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

// Chọn tài khoản được dùng mã. Không chọn ai = mọi tài khoản đều dùng được (assignedUsers rỗng).
// Các tài khoản đã chọn gửi đi bằng ô ẩn "au", nên lọc danh sách không làm mất lựa chọn.
function AssignUsers({ value }) {
  const [users, setUsers] = useState(null);
  const [only, setOnly] = useState(value.length > 0);
  const [picked, setPicked] = useState(() => new Set(value.map(String)));
  const [q, setQ] = useState('');
  useEffect(() => {
    let alive = true;
    adminApi('/admin/users?role=client&limit=100')
      .then((x) => alive && setUsers(x.data))
      .catch((e) => { if (alive) { setUsers([]); toast(e.message, 'err'); } });
    return () => { alive = false; };
  }, []);
  const toggle = (id) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const key = plain(q.trim());
  const list = (users || []).filter((u) => !key || plain(`${u.fullName} ${u.email} ${u.phone || ''}`).includes(key));

  return (
    <div className="field" role="group" aria-labelledby="dc-scope">
      <label id="dc-scope">Áp dụng cho</label>
      <div className="checks">
        <label><input type="radio" name="scope" value="all" checked={!only} onChange={() => setOnly(false)} /> Mọi tài khoản</label>
        <label><input type="radio" name="scope" value="some" checked={only} onChange={() => setOnly(true)} /> Chỉ một số tài khoản</label>
      </div>
      {only && (
        <div className="assign-box">
          <input type="search" placeholder="Tìm theo tên, email, SĐT" aria-label="Tìm tài khoản" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="assign-list">
            {users === null && <p className="muted">Đang tải...</p>}
            {users && !list.length && <p className="muted">Không có tài khoản phù hợp</p>}
            {list.map((u) => (
              <label key={u._id}>
                <input type="checkbox" checked={picked.has(u._id)} onChange={() => toggle(u._id)} />
                <span><b>{u.fullName}</b> <span className="muted">{u.email}{u.status === false ? ' (đã khoá)' : ''}</span></span>
              </label>
            ))}
          </div>
          <p className="hint">Đã chọn {picked.size} tài khoản. Chỉ những tài khoản này thấy mã ở trang thanh toán và dùng được mã.</p>
          {[...picked].map((id) => <input key={id} type="hidden" name="au" value={id} />)}
        </div>
      )}
    </div>
  );
}

function DiscountForm({ row: r }) {
  return (
    <>
      <Field label="Mã khuyến mãi *" name="code" defaultValue={r.code || ''} required style={{ textTransform: 'uppercase' }} autoComplete="off" spellCheck={false} />
      <div className="row">
        <Field label="Loại giảm" id="dc-type">
          <select id="dc-type" name="type" defaultValue={r.type === 'fixed' ? 'fixed' : 'percentage'}><option value="percentage">Theo %</option><option value="fixed">Số tiền cố định</option></select>
        </Field>
        <Field label="Giá trị giảm *" name="value" type="number" min="1" required defaultValue={r.value ?? ''} />
      </div>
      <div className="row">
        <Field label="Giảm tối đa (cho loại %)" name="maxDiscount" type="number" min="0" defaultValue={r.maxDiscount ?? ''} />
        <Field label="Đơn tối thiểu" name="minOrder" type="number" min="0" defaultValue={r.minOrder ?? 0} />
      </div>
      <div className="row">
        <Field label="Ngày bắt đầu *" name="startDate" type="date" required defaultValue={toDateInput(r.startDate)} />
        <Field label="Ngày kết thúc *" name="endDate" type="date" required defaultValue={toDateInput(r.endDate)} />
      </div>
      <div className="row">
        <Field label="Số lượt tối đa (cả cửa hàng)" name="maxUsage" type="number" min="1" defaultValue={r.maxUsage ?? 100} />
        <Field label="Mỗi tài khoản dùng tối đa (lần)" name="perUserLimit" type="number" min="1" defaultValue={r.perUserLimit ?? 1} />
      </div>
      <Field label="Mô tả (khách thấy ở ví mã giảm giá)" name="description" maxLength={200} defaultValue={r.description || ''} placeholder="VD: Tri ân khách quen" />
      <AssignUsers value={r.assignedUsers || []} />
      <Check name="status" label="Đang bật" defaultChecked={r.status !== false} />
    </>
  );
}
export const DiscountsAdmin = () => (
  <Crud
    endpoint="/discounts"
    canDelete={false}
    searchPlaceholder="Tìm mã"
    columns={[
      ['Mã', (r) => <b>{r.code}</b>],
      ['Giảm', (r) => (r.type === 'percentage' ? `${r.value}%${r.maxDiscount ? ` (tối đa ${money(r.maxDiscount)})` : ''}` : money(r.value))],
      ['Đơn tối thiểu', (r) => money(r.minOrder)],
      ['Thời gian', (r) => `${fmtDate(r.startDate)} – ${fmtDate(r.endDate)}`],
      ['Đã dùng', (r) => `${r.usedCount}/${r.maxUsage}`],
      ['Áp dụng cho', (r) => (r.assignedUsers?.length ? `${r.assignedUsers.length} tài khoản` : 'Mọi tài khoản')],
      ['Trạng thái', (r) => (r.status ? <span className="status completed">Bật</span> : <span className="status cancelled">Tắt</span>)],
    ]}
    Form={DiscountForm}
    toBody={(f) => {
      const assignedUsers = f.get('scope') === 'some' ? f.getAll('au') : [];
      if (f.get('scope') === 'some' && !assignedUsers.length) throw new Error('Chọn ít nhất một tài khoản, hoặc chọn "Mọi tài khoản"');
      return {
        code: f.get('code'), type: f.get('type'), value: Number(f.get('value')), maxDiscount: f.get('maxDiscount') ? Number(f.get('maxDiscount')) : null,
        minOrder: Number(f.get('minOrder') || 0), startDate: f.get('startDate'), endDate: `${f.get('endDate')}T23:59:59`, maxUsage: Number(f.get('maxUsage') || 100),
        perUserLimit: Number(f.get('perUserLimit') || 1), description: (f.get('description') || '').trim(), assignedUsers, status: !!f.get('status'),
      };
    }}
  />
);

// ---------- Bài viết ----------
function PostForm({ row: r }) {
  return (
    <>
      <Field label="Tiêu đề *" name="title" defaultValue={r.title || ''} required maxLength={200} />
      <Field label="Ảnh đại diện (đường dẫn)" name="thumbnail" defaultValue={r.thumbnail || ''} />
      <Field label="Tóm tắt" id="po-sum"><textarea id="po-sum" name="summary" rows="2" defaultValue={r.summary || ''} /></Field>
      <Field label="Nội dung (cho phép HTML đơn giản: <p>, <b>, <ul>, <a>, <img>; script và onclick/onerror sẽ bị bỏ khi hiển thị)" id="po-content"><textarea id="po-content" name="content" rows="8" defaultValue={r.content || ''} /></Field>
      <Check name="status" label="Hiển thị" defaultChecked={r.status !== false} />
    </>
  );
}
export const PostsAdmin = () => (
  <Crud
    endpoint="/posts"
    searchPlaceholder="Tìm tiêu đề"
    columns={[
      ['', (r) => (r.thumbnail ? <img src={r.thumbnail} alt="" /> : '')],
      ['Tiêu đề', (r) => <b>{r.title}</b>],
      ['Ngày tạo', (r) => fmtDate(r.createdAt)],
      ['Trạng thái', (r) => <Shown on={r.status} />],
    ]}
    Form={PostForm}
    toBody={(f) => ({ title: f.get('title'), thumbnail: f.get('thumbnail'), summary: f.get('summary'), content: f.get('content'), status: !!f.get('status') })}
  />
);
