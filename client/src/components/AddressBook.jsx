// Sổ địa chỉ dùng ở trang Thanh toán và bước Giao hàng của Đặt hoa theo yêu cầu (kiểu TikTok Shop):
// hiện địa chỉ đang dùng (mặc định là địa chỉ mặc định), nút Thay đổi ở góc phải mở danh sách để chọn,
// thêm, sửa, xoá. Không có ô nhập tên / SĐT / địa chỉ rời.
import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './Icon.jsx';
import { api } from '../lib/api.js';
import { confirmDialog } from '../lib/dialog.js';
import { viMessage, showFieldError } from '../lib/formMessage.js';
import { toast } from '../lib/toast.js';

// Địa chỉ cũ lưu tách phường/tỉnh, địa chỉ mới chỉ có 1 dòng -> ghép những phần có dữ liệu
export const fullAddress = (a) => [a.detail, a.ward, a.province].filter(Boolean).join(', ');

// Kiểm tra các ô trong một khung (không phải <form>) theo cùng thông báo tiếng Việt
function validateBox(box) {
  const bad = [...box.querySelectorAll('input, select, textarea')].find((el) => el.willValidate && !el.checkValidity());
  if (!bad) return true;
  const msg = viMessage(bad);
  showFieldError(bad, msg);
  toast(msg, 'err');
  bad.focus();
  return false;
}

// Một địa chỉ: tên, SĐT, địa chỉ, nhãn Mặc định
function AddressLines({ a }) {
  return (
    <>
      <div className="addr-name"><b>{a.receiverName}</b> <span className="addr-phone">{a.receiverPhone}</span></div>
      <div className="addr-text">{fullAddress(a)}</div>
      {a.isDefault && <span className="addr-default">Mặc định</span>}
    </>
  );
}

// Thêm / sửa một địa chỉ trong sổ địa chỉ (khung nằm trong form thanh toán nên không dùng <form> lồng nhau)
function AddressEditor({ address, onSaved, onCancel, onDeleted, first }) {
  const box = useRef(null);
  const [busy, setBusy] = useState(false);
  const [v, setV] = useState({
    receiverName: address?.receiverName || '',
    receiverPhone: address?.receiverPhone || '',
    detail: address ? fullAddress(address) : '',
    isDefault: address ? address.isDefault : first,
  });
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  useEffect(() => { box.current?.querySelector('input')?.focus(); }, []);

  const save = async () => {
    if (!validateBox(box.current)) return;
    setBusy(true);
    try {
      const body = { receiverName: v.receiverName.trim(), receiverPhone: v.receiverPhone.trim(), detail: v.detail.trim(), province: '', ward: '', isDefault: v.isDefault };
      const { data } = address
        ? await api(`/addresses/${address._id}`, { method: 'PUT', body })
        : await api('/addresses', { method: 'POST', body });
      toast(address ? 'Đã lưu địa chỉ' : 'Đã thêm địa chỉ');
      onSaved(data);
    } catch (e) { toast(e.message, 'err'); setBusy(false); }
  };
  const remove = async () => {
    const ok = await confirmDialog({ title: 'Xoá địa chỉ', message: `Xoá địa chỉ của ${address.receiverName}?`, okText: 'Xoá', cancelText: 'Giữ lại', danger: true });
    if (!ok) return;
    try { await api(`/addresses/${address._id}`, { method: 'DELETE' }); toast('Đã xoá địa chỉ'); onDeleted(address._id); }
    catch (e) { toast(e.message, 'err'); }
  };
  // Enter trong khung này là lưu địa chỉ, không gửi cả đơn hàng
  const onKey = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') { e.preventDefault(); save(); } };

  return (
    <div className="addr-editor" ref={box} onKeyDown={onKey}>
      <div className="addr-editor-title">{address ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}</div>
      <div className="row">
        <div className="field"><label htmlFor="ae-name">Tên người nhận *</label><input id="ae-name" required autoComplete="name" value={v.receiverName} onChange={set('receiverName')} /></div>
        <div className="field"><label htmlFor="ae-phone">Số điện thoại *</label><input id="ae-phone" type="tel" required pattern="0[0-9]{9}" title="10 số, bắt đầu bằng 0" autoComplete="tel" value={v.receiverPhone} onChange={set('receiverPhone')} /></div>
      </div>
      <div className="field"><label htmlFor="ae-detail">Địa chỉ *</label><input id="ae-detail" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" value={v.detail} onChange={set('detail')} /></div>
      <label className="addr-check"><input type="checkbox" checked={v.isDefault} disabled={address?.isDefault} onChange={set('isDefault')} /> Đặt làm địa chỉ mặc định</label>
      <div className="addr-editor-actions">
        <button type="button" className="btn btn-sm" disabled={busy} onClick={save}>{busy ? 'Đang lưu...' : 'Lưu địa chỉ'}</button>
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>Huỷ</button>
        {address && <button type="button" className="link addr-delete" onClick={remove}>Xoá địa chỉ</button>}
      </div>
    </div>
  );
}

// Trạng thái sổ địa chỉ của tài khoản: danh sách, địa chỉ đang chọn, đang xem / chọn / sửa
export function useAddressBook(token) {
  const [addrs, setAddrs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [mode, setMode] = useState('view'); // view | list (chọn địa chỉ) | edit (thêm/sửa)
  const [editing, setEditing] = useState(null); // địa chỉ đang sửa, null = thêm mới
  const pickDefault = (list, keep) => (keep && list.some((a) => a._id === keep) ? keep : list.length ? (list.find((a) => a.isDefault) || list[0])._id : '');
  const reload = useCallback(async (keep) => {
    const { data: list } = await api('/addresses');
    setAddrs(list);
    setSelectedId(pickDefault(list, keep));
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!token) { setAddrs([]); setSelectedId(''); setLoaded(false); return; }
    reload().catch((e) => toast(e.message, 'err'));
  }, [token, reload]);
  const selected = addrs.find((a) => a._id === selectedId) || null;
  const addNew = () => { setEditing(null); setMode('edit'); };
  // Kiểm tra trước khi gửi đơn: trả về địa chỉ đang chọn, hoặc null (đã báo lỗi và mở khung cần làm)
  const require = () => {
    if (mode === 'edit') { toast('Lưu hoặc huỷ địa chỉ đang sửa trước khi đặt hàng', 'err'); return null; }
    if (mode === 'list') { toast('Chọn một địa chỉ nhận hàng trước khi đặt hàng', 'err'); return null; }
    if (!selected) { toast('Vui lòng thêm địa chỉ nhận hàng trước khi đặt hàng', 'err'); addNew(); return null; }
    return selected;
  };
  return { addrs, loaded, selected, selectedId, setSelectedId, mode, setMode, editing, setEditing, reload, addNew, require };
}

// Khung địa chỉ nhận hàng. guestText: chữ hiện khi chưa đăng nhập
export function AddressSection({ book, guest, guestText = 'Đăng nhập để chọn địa chỉ nhận hàng trong sổ địa chỉ của bạn.' }) {
  const { addrs, loaded, selected, selectedId, setSelectedId, mode, setMode, editing, setEditing, reload } = book;
  return (
    <>
          {/* Chưa đăng nhập: địa chỉ lấy từ sổ địa chỉ của tài khoản, đăng nhập xong mới chọn */}
          {guest && (
            <div className="addr-card">
              <Icon name="mapPin" />
              <div className="addr-body"><div className="addr-text">{guestText}</div></div>
            </div>
          )}

          {/* Địa chỉ đang dùng (mặc định là địa chỉ mặc định của sổ), nút Thay đổi ở góc phải */}
          {!guest && selected && mode === 'view' && (
            <div className="addr-card">
              <Icon name="mapPin" />
              <div className="addr-body"><AddressLines a={selected} /></div>
              <button type="button" className="link addr-change" onClick={() => setMode('list')}>Thay đổi</button>
            </div>
          )}

          {/* Sổ địa chỉ trống */}
          {!guest && loaded && !addrs.length && mode === 'view' && (
            <div className="addr-card">
              <Icon name="mapPin" />
              <div className="addr-body"><div className="addr-text">Bạn chưa có địa chỉ nhận hàng nào.</div></div>
              <button type="button" className="link addr-change" onClick={() => { setEditing(null); setMode('edit'); }}>+ Thêm địa chỉ</button>
            </div>
          )}

          {/* Sổ địa chỉ: chọn một địa chỉ, sửa, hoặc thêm địa chỉ mới */}
          {!guest && mode === 'list' && (
            <div className="addr-book">
              <button type="button" className="addr-add" onClick={() => { setEditing(null); setMode('edit'); }}>
                <span><Icon name="plus" /> Thêm địa chỉ</span><span aria-hidden="true">›</span>
              </button>
              <div role="radiogroup" aria-label="Địa chỉ của bạn">
                {addrs.map((a) => (
                  <div key={a._id} className={`addr-row ${a._id === selectedId ? 'on' : ''}`}>
                    <button type="button" role="radio" aria-checked={a._id === selectedId} className="addr-pick" onClick={() => { setSelectedId(a._id); setMode('view'); }}>
                      <span className="addr-radio" aria-hidden="true" />
                      <span className="addr-body"><AddressLines a={a} /></span>
                    </button>
                    <button type="button" className="link addr-edit" onClick={() => { setEditing(a); setMode('edit'); }} aria-label={`Chỉnh sửa địa chỉ của ${a.receiverName}`}>Chỉnh sửa</button>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 10 }} onClick={() => setMode('view')}>Đóng</button>
            </div>
          )}

          {!guest && mode === 'edit' && (
            <AddressEditor
              key={editing?._id || 'new'}
              address={editing}
              first={!addrs.length}
              onCancel={() => setMode(addrs.length ? 'list' : 'view')}
              onSaved={async (a) => { await reload(a._id); setMode('view'); }}
              onDeleted={async () => { await reload(selectedId); setMode('list'); }}
            />
          )}

    </>
  );
}
