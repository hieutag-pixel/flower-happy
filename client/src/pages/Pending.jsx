// Trang tạm cho phần chưa chuyển sang React. Sẽ bỏ khi mọi trang đã chuyển xong.
import { useTitle } from '../lib/hooks.js';

const OLD_SITE = 'http://localhost:5000';

export default function Pending({ title, step, oldPath }) {
  useTitle(title);
  return (
    <main className="container" style={{ padding: '56px 0 80px' }}>
      <div className="panel empty">
        <h1 className="page-title" style={{ marginTop: 0 }}>{title}</h1>
        <p className="muted">Trang này đang được chuyển sang React, sẽ có ở bước {step}.</p>
        {oldPath && (
          <p style={{ marginTop: 16 }}>
            <a className="btn btn-outline" href={OLD_SITE + oldPath}>Mở trang ở bản cũ</a>
          </p>
        )}
      </div>
    </main>
  );
}
