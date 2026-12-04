// Khung thông báo (toast). Trang khách: đặt ngay dưới thanh header để không che biểu tượng giỏ hàng.
import { useEffect, useState } from 'react';
import { registerToast } from '../lib/toast.js';

let seq = 0;

export default function ToastHost() {
  const [items, setItems] = useState([]);
  const [top, setTop] = useState(null);

  useEffect(() => registerToast((msg, type) => {
    const header = document.querySelector('.header');
    setTop(header ? Math.max(header.getBoundingClientRect().bottom, 0) + 12 : null);
    const id = ++seq;
    setItems((list) => [...list, { id, msg, type }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 3200);
  }), []);

  return (
    <div id="toast" style={top != null ? { top } : undefined} role="status" aria-live="polite">
      {items.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>)}
    </div>
  );
}
