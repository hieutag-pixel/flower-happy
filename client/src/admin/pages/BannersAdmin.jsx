// Quản trị 3 banner chạy ở đầu trang chủ: sửa tên, đường dẫn khi bấm, ảnh và ẩn/hiện.
// Ảnh chỉ nhận đúng tỉ lệ banner 2400 x 1040 (= khung 1200 x 520, lệch tối đa 2%) và rộng từ 1200px, để ảnh không bị cắt hay mờ.
import { useCallback, useEffect, useState } from 'react';
import { BANNER_SIZE } from '../../components/BannerSlider.jsx';
import { toast } from '../../lib/toast.js';
import { adminApi, uploadImage } from '../adminAuth.js';
import { Check, Field, Modal, Shown, usePageReady } from '../ui.jsx';

const RATIO = BANNER_SIZE.width / BANNER_SIZE.height;
const MIN_WIDTH = 1200;

// Đọc kích thước thật của ảnh trước khi tải lên
function readSize(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { reject(new Error('Không đọc được file ảnh')); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

export async function checkBannerFile(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Ảnh banner phải là JPG, PNG hoặc WebP');
  const { width, height } = await readSize(file);
  const off = Math.abs(width / height - RATIO) / RATIO;
  if (off > 0.02) {
    throw new Error(`Ảnh ${width} x ${height} không đúng tỉ lệ banner. Cần ảnh ${BANNER_SIZE.width} x ${BANNER_SIZE.height} (hoặc cùng tỉ lệ, VD 1200 x 520).`);
  }
  if (width < MIN_WIDTH) throw new Error(`Ảnh rộng ${width}px, quá nhỏ nên sẽ bị mờ. Cần rộng từ ${MIN_WIDTH}px (nên dùng ${BANNER_SIZE.width} x ${BANNER_SIZE.height}).`);
}

function BannerImage({ value }) {
  const [url, setUrl] = useState(value || '');
  const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      await checkBannerFile(file);
      setUrl(await uploadImage(file));
      toast('Đã tải ảnh lên, bấm Lưu để áp dụng');
    } catch (err) { toast(err.message, 'err'); }
    setBusy(false);
  };
  return (
    <div className="field">
      <label htmlFor="banner-file">Ảnh banner * <small className="muted">({BANNER_SIZE.width} x {BANNER_SIZE.height})</small></label>
      {url && <img className="banner-preview" src={url} alt="Ảnh banner đang dùng" />}
      <input type="hidden" name="image" value={url} />
      <input id="banner-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} disabled={busy} />
      <small className="muted">{busy ? 'Đang kiểm tra và tải ảnh...' : 'Chỉ nhận ảnh đúng tỉ lệ banner, rộng từ 1200px, tối đa 5MB.'}</small>
    </div>
  );
}

function BannerForm({ row }) {
  return (
    <>
      <BannerImage value={row.image} />
      <Field label="Tên banner * (chữ thay thế khi ảnh không tải được)" name="title" defaultValue={row.title || ''} required maxLength={100} />
      <Field label="Đường dẫn khi bấm *" name="url" defaultValue={row.url || ''} required placeholder="/san-pham?sort=best hoặc https://..." />
      <Check name="status" label="Hiện trên trang chủ" defaultChecked={row.status !== false} />
    </>
  );
}

export default function BannersAdmin() {
  const [list, setList] = useState(null);
  const [modal, setModal] = useState(null);
  usePageReady(list !== null);

  const load = useCallback(async () => {
    try { setList((await adminApi('/banners?limit=10')).data); }
    catch (e) { toast(e.message, 'err'); setList((l) => l || []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = (row, i) => setModal({
    title: `Sửa banner ${i + 1}`,
    body: <BannerForm key={row._id} row={row} />,
    onSubmit: async (f) => {
      const url = String(f.get('url') || '').trim();
      if (!/^(\/(?!\/)|https?:\/\/)\S*$/i.test(url)) throw new Error('Đường dẫn phải bắt đầu bằng / (trang trong web) hoặc http:// / https://');
      if (!f.get('image')) throw new Error('Chưa có ảnh banner');
      await adminApi(`/banners/${row._id}`, { method: 'PUT', body: { title: f.get('title'), url, image: f.get('image'), status: !!f.get('status') } });
      toast('Đã lưu banner');
      load();
    },
  });

  return (
    <>
      <p className="muted" style={{ marginTop: 0 }}>
        Trang chủ chạy lần lượt các banner đang hiện, mỗi banner 3 giây. Ảnh cần đúng tỉ lệ {BANNER_SIZE.width} x {BANNER_SIZE.height}.
      </p>
      {list && !list.length && <div className="panel empty-row muted">Chưa có banner. Tắt rồi bật lại backend để máy chủ tạo 3 banner mặc định.</div>}
      <div className="banner-admin">
        {list?.map((b, i) => (
          <div className="panel banner-card" key={b._id}>
            <img src={b.image} alt={b.title} />
            <div className="banner-card-info">
              <b>{i + 1}. {b.title}</b>
              <small className="muted">Bấm vào mở: <code>{b.url}</code></small>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
                <Shown on={b.status} />
                <button type="button" className="btn btn-outline btn-sm" onClick={() => open(b, i)} aria-label={`Sửa banner ${b.title}`}>Sửa</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <Modal modal={modal} onClose={() => setModal(null)} />
    </>
  );
}
