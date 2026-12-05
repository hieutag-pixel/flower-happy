// Mảnh giao diện dùng chung của trang quản trị: hộp thoại, ô nhập, nhãn trạng thái
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { toast } from '../lib/toast.js';
import { validateForm } from '../lib/formMessage.js';

// Nhãn Hiển thị / Ẩn
export const Shown = ({ on }) => (on ? <span className="status completed">Hiển thị</span> : <span className="status cancelled">Ẩn</span>);

// Ô nhập có nhãn. Mọi thuộc tính khác (type, required, min...) chuyển thẳng cho <input>
export function Field({ label, children, ...props }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={props.id || id}>{label}</label>
      {children || <input id={id} {...props} />}
    </div>
  );
}

export function Check({ name, label, defaultChecked }) {
  return (
    <label style={{ fontWeight: 400, display: 'flex', gap: 8, alignItems: 'center' }}>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} style={{ width: 'auto' }} /> {label}
    </label>
  );
}

export const toDateInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

// Hộp thoại dùng chung (thẻ <dialog> như bản cũ). modal = { title, body, onSubmit, submitText } hoặc null.
// onSubmit(formData) ném lỗi thì hiện toast và giữ hộp thoại; thành công thì đóng.
export function Modal({ modal, onClose }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false); // chặn bấm Lưu hai lần liền: state busy cập nhật chậm hơn một nhịp
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (modal && !d.open) d.showModal();
    if (!modal && d.open) d.close();
  }, [modal]);

  const submit = async (e) => {
    e.preventDefault();
    if (!modal?.onSubmit) { onClose(); return; }
    if (sending.current || !validateForm(e.currentTarget)) return;
    sending.current = true;
    setBusy(true);
    try {
      await modal.onSubmit(new FormData(e.currentTarget));
      onClose();
    } catch (err) { toast(err.message, 'err'); }
    sending.current = false;
    setBusy(false);
  };

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="modalTitle">
      <form noValidate method="dialog" onSubmit={submit}>
        <h2 id="modalTitle">{modal?.title}</h2>
        <div>{modal?.body}</div>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>Đóng</button>
          {modal?.onSubmit && <button className="btn" disabled={busy}>{busy ? 'Đang lưu...' : modal.submitText || 'Lưu'}</button>}
        </div>
      </form>
    </dialog>
  );
}

// Trên điện thoại menu chiếm cả màn hình đầu: bấm mục nào thì cuộn xuống tiêu đề mục đó,
// sau khi nội dung đã tải xong (lúc còn "Đang tải..." trang chưa đủ dài để cuộn tới).
export const AdminPageContext = createContext({ ready: () => {} });
export function usePageReady(isReady) {
  const { ready } = useContext(AdminPageContext);
  useEffect(() => { if (isReady) ready(); }, [isReady, ready]);
}
