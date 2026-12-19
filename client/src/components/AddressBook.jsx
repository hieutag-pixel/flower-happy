// Sổ địa chỉ dùng ở trang Thanh toán và bước Giao hàng của Đặt hoa theo yêu cầu:
// - hiện địa chỉ đang dùng (mặc định là địa chỉ mặc định, tức địa chỉ khách nhập lúc đăng ký), nút Thay đổi ở góc phải
// - bấm Thay đổi mở popup Sổ địa chỉ: chọn địa chỉ khác, thêm, sửa, xoá, đặt mặc định ngay trong popup.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { api } from '../lib/api.js';
import { confirmDialog } from '../lib/dialog.js';
import { validateForm, fieldError } from '../lib/formMessage.js';
import { toast } from '../lib/toast.js';

// Địa chỉ cũ lưu tách phường/tỉnh, địa chỉ mới chỉ có 1 dòng -> ghép những phần có dữ liệu
export const fullAddress = (a) => [a.detail, a.ward, a.province].filter(Boolean).join(', ');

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

// Trạng thái sổ địa chỉ của tài khoản: danh sách, địa chỉ đang chọn, popup đang mở hay không
export function useAddressBook(token) {
  const [addrs, setAddrs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [open, setOpen] = useState(false);
  // keep: giữ địa chỉ đang chọn nếu vẫn còn, không thì lấy địa chỉ mặc định
  const reload = useCallback(async (keep) => {
    const { data: list } = await api('/addresses');
    setAddrs(list);
    setSelectedId((cur) => {
      const want = keep ?? cur;
      return want && list.some((a) => a._id === want) ? want : list.length ? (list.find((a) => a.isDefault) || list[0])._id : '';
    });
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!token) { setAddrs([]); setSelectedId(''); setLoaded(false); return; }
    reload('').catch((e) => toast(e.message, 'err'));
  }, [token, reload]);
  const selected = addrs.find((a) => a._id === selectedId) || null;
  // Kiểm tra trước khi gửi đơn: trả về địa chỉ đang chọn, hoặc null (đã báo và mở sổ địa chỉ)
  const require = () => {
    if (selected) return selected;
    toast('Vui lòng thêm địa chỉ nhận hàng trước khi đặt hàng', 'err');
    setOpen(true);
    return null;
  };
  return { addrs, loaded, selected, selectedId, setSelectedId, open, setOpen, reload, require };
}

// Form thêm / sửa địa chỉ trong popup
function AddressForm({ address, first, onDone, onCancel }) {
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    e.stopPropagation(); // popup gắn ngoài trang nhưng sự kiện vẫn lan lên form đặt hàng: chặn lại
    const form = e.currentTarget;
    if (!validateForm(form)) return;
    const f = Object.fromEntries(new FormData(form));
    const body = { receiverName: f.receiverName.trim(), receiverPhone: f.receiverPhone.trim(), detail: f.detail.trim(), province: '', ward: '' };
    if (f.isDefault || first) body.isDefault = true;
    setBusy(true);
    try {
      const { data } = address
        ? await api(`/addresses/${address._id}`, { method: 'PUT', body })
        : await api('/addresses', { method: 'POST', body });
      toast(address ? 'Đã lưu địa chỉ' : 'Đã thêm địa chỉ');
      onDone(data);
    } catch (err) {
      if (/điện thoại|SĐT/i.test(err.message)) fieldError(form, 'receiverPhone', err.message);
      else if (/địa chỉ/i.test(err.message)) fieldError(form, 'detail', err.message);
      else toast(err.message, 'err');
      setBusy(false);
    }
  };
  return (
    <form noValidate className="addr-form" onSubmit={submit}>
      <h4>{address ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'}</h4>
      <div className="row">
        <div className="field"><label htmlFor="ab-name">Người nhận *</label><input id="ab-name" name="receiverName" required autoComplete="name" defaultValue={address?.receiverName || ''} /></div>
        <div className="field"><label htmlFor="ab-phone">Số điện thoại *</label><input id="ab-phone" name="receiverPhone" type="tel" required pattern="0[0-9]{9}" inputMode="tel" title="10 số, bắt đầu bằng 0" autoComplete="tel" defaultValue={address?.receiverPhone || ''} /></div>
      </div>
      <div className="field"><label htmlFor="ab-detail">Địa chỉ *</label><input id="ab-detail" name="detail" required autoComplete="street-address" placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" defaultValue={address ? fullAddress(address) : ''} /></div>
      {!first && !address?.isDefault && <label className="check-label"><input type="checkbox" name="isDefault" /> Đặt làm địa chỉ mặc định</label>}
      <div className="addr-form-actions">
        <button type="button" className="btn btn-outline btn-sm" onClick={onCancel}>Quay lại</button>
        <button className="btn btn-sm" disabled={busy}>{busy ? 'Đang lưu...' : address ? 'Lưu địa chỉ' : 'Thêm địa chỉ'}</button>
      </div>
    </form>
  );
}

// Popup Sổ địa chỉ: chọn địa chỉ cho đơn này; thêm, sửa, xoá, đặt mặc định
function AddressBookModal({ book }) {
  const { addrs, selectedId, setSelectedId, setOpen, reload } = book;
  const [view, setView] = useState(addrs.length ? 'list' : 'new'); // list | new | edit
  const [editing, setEditing] = useState(null);
  const boxRef = useRef(null);
  const backTo = useRef(document.activeElement);
  const close = useCallback(() => { setOpen(false); setTimeout(() => backTo.current?.focus?.(), 0); }, [setOpen]);

  // Esc để đóng, giữ phím Tab trong popup, khoá cuộn trang phía sau
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('.dialog-backdrop')) { e.preventDefault(); close(); }
      if (e.key === 'Tab' && boxRef.current) {
        const items = [...boxRef.current.querySelectorAll('button:not(:disabled), input, a[href]')];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1]?.focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0]?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [close]);
  // Đổi màn trong popup: đưa con trỏ vào phần tử đầu tiên
  useEffect(() => {
    boxRef.current?.querySelector(view === 'list' ? '.addr-row.on .addr-pick, .addr-pick, button' : 'input')?.focus();
  }, [view]);

  const pick = (id) => { setSelectedId(id); close(); };
  const remove = async (a) => {
    const ok = await confirmDialog({ title: 'Xoá địa chỉ', message: `Xoá địa chỉ của ${a.receiverName}?\n${fullAddress(a)}`, okText: 'Xoá', cancelText: 'Giữ lại', danger: true });
    if (!ok) return;
    try {
      await api(`/addresses/${a._id}`, { method: 'DELETE' });
      toast('Đã xoá địa chỉ');
      await reload(selectedId === a._id ? '' : selectedId);
      if (addrs.length <= 1) setView('new');
    } catch (e) { toast(e.message, 'err'); }
  };
  const setDefault = async (a) => {
    try { await api(`/addresses/${a._id}`, { method: 'PUT', body: { isDefault: true } }); toast('Đã đặt làm địa chỉ mặc định'); await reload(); }
    catch (e) { toast(e.message, 'err'); }
  };

  return createPortal(
    <div className="dialog-backdrop addr-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="dialog addr-modal" role="dialog" aria-modal="true" aria-labelledby="addr-modal-title" ref={boxRef}>
        <div className="addr-modal-head">
          <h3 id="addr-modal-title">Sổ địa chỉ</h3>
          <button type="button" className="addr-modal-x" onClick={close} aria-label="Đóng sổ địa chỉ">×</button>
        </div>

        {view === 'list' && (
          <>
            <p className="hint" style={{ marginTop: 0 }}>Chọn địa chỉ nhận hàng cho đơn này.</p>
            <div role="radiogroup" aria-label="Địa chỉ của bạn" className="addr-modal-list">
              {addrs.map((a) => (
                <div key={a._id} className={`addr-row ${a._id === selectedId ? 'on' : ''}`}>
                  <button type="button" role="radio" aria-checked={a._id === selectedId} className="addr-pick" onClick={() => pick(a._id)}>
                    <span className="addr-radio" aria-hidden="true" />
                    <span className="addr-body"><AddressLines a={a} /></span>
                  </button>
                  <div className="addr-row-actions">
                    <button type="button" className="link" onClick={() => { setEditing(a); setView('edit'); }} aria-label={`Sửa địa chỉ của ${a.receiverName}`}>Sửa</button>
                    {!a.isDefault && <button type="button" className="link" onClick={() => setDefault(a)} aria-label={`Đặt địa chỉ của ${a.receiverName} làm mặc định`}>Đặt mặc định</button>}
                    <button type="button" className="link danger" onClick={() => remove(a)} aria-label={`Xoá địa chỉ của ${a.receiverName}`}>Xoá</button>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-outline btn-block" style={{ marginTop: 14 }} onClick={() => { setEditing(null); setView('new'); }}>
              <Icon name="plus" /> Thêm địa chỉ mới
            </button>
          </>
        )}

        {view !== 'list' && (
          <AddressForm
            key={editing?._id || 'new'}
            address={view === 'edit' ? editing : null}
            first={!addrs.length}
            onCancel={() => (addrs.length ? setView('list') : close())}
            onDone={async (a) => {
              // Thêm mới thì dùng luôn địa chỉ đó cho đơn; sửa thì quay về danh sách
              if (view === 'new') { await reload(a._id); close(); }
              else { await reload(); setView('list'); }
            }}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}

// Khung địa chỉ nhận hàng. guestText: chữ hiện khi chưa đăng nhập
export function AddressSection({ book, guest, guestText = 'Đăng nhập để chọn địa chỉ nhận hàng trong sổ địa chỉ của bạn.' }) {
  const { addrs, loaded, selected, open, setOpen } = book;
  if (guest) {
    return (
      <div className="addr-sel">
        <Icon name="mapPin" />
        <div className="addr-body"><div className="addr-text">{guestText}</div></div>
      </div>
    );
  }
  return (
    <>
      {selected ? (
        <div className="addr-sel">
          <Icon name="mapPin" />
          <div className="addr-body"><AddressLines a={selected} /></div>
          <button type="button" className="link addr-change" onClick={() => setOpen(true)}>Thay đổi</button>
        </div>
      ) : loaded && !addrs.length ? (
        <div className="addr-sel">
          <Icon name="mapPin" />
          <div className="addr-body"><div className="addr-text">Bạn chưa có địa chỉ nhận hàng nào.</div></div>
          <button type="button" className="link addr-change" onClick={() => setOpen(true)}>Thay đổi</button>
        </div>
      ) : null}
      {open && <AddressBookModal book={book} />}
    </>
  );
}
