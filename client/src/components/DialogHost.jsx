// Khung hộp thoại xác nhận dùng chung (lib/dialog.js). Esc hoặc bấm nền tối = Thôi; Enter = đồng ý.
// Mở ra thì đưa con trỏ vào nút/ô đầu tiên, đóng lại thì trả con trỏ về chỗ cũ.
import { useEffect, useRef, useState } from 'react';
import { registerDialog } from '../lib/dialog.js';

export default function DialogHost() {
  const [d, setD] = useState(null);
  const [value, setValue] = useState('');
  const boxRef = useRef(null);
  const backTo = useRef(null);

  useEffect(() => registerDialog((opts) => {
    backTo.current = document.activeElement;
    setValue(opts.defaultValue || '');
    setD(opts);
  }), []);

  const close = (result) => {
    d?.resolve(result);
    setD(null);
    setTimeout(() => backTo.current?.focus?.(), 0);
  };
  const ok = () => {
    if (d.input) {
      if (d.required && !value.trim()) return;
      close(value.trim());
    } else close(true);
  };
  const cancel = () => close(d?.input ? null : false);

  // Mở hộp thoại: đưa con trỏ vào ô nhập (hoặc nút đồng ý)
  useEffect(() => {
    if (d) boxRef.current?.querySelector('textarea, input, button.dialog-ok')?.focus();
  }, [d]);

  useEffect(() => {
    if (!d) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
      // Giữ phím Tab trong hộp thoại
      if (e.key === 'Tab' && boxRef.current) {
        const items = [...boxRef.current.querySelectorAll('button, textarea, input')];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }); // chạy lại mỗi lần render để cancel() luôn thấy d mới nhất

  if (!d) return null;
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) cancel(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title" ref={boxRef}>
        <h3 id="dialog-title">{d.title || (d.input ? 'Nhập thông tin' : 'Xác nhận')}</h3>
        <p className="dialog-msg">{d.message}</p>
        {d.input && (
          <textarea
            aria-label={d.message}
            rows={3}
            value={value}
            placeholder={d.placeholder || ''}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ok(); } }}
          />
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-outline" onClick={cancel}>{d.cancelText}</button>
          <button type="button" className={`btn dialog-ok${d.danger ? ' btn-danger' : ''}`} onClick={ok}
            disabled={d.input && d.required && !value.trim()}>{d.okText}</button>
        </div>
      </div>
    </div>
  );
}
