import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTitle } from '../lib/hooks.js';
import { legacyTarget, PATHS } from '../paths.js';

export function NotFoundPage() {
  useTitle('Không tìm thấy trang');
  return (
    <main className="container" style={{ padding: '56px 0 80px' }}>
      <div className="panel empty">
        <h1 className="page-title" style={{ marginTop: 0 }}>Không tìm thấy trang</h1>
        <p className="muted">Đường dẫn có thể đã đổi hoặc gõ nhầm.</p>
        <p style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
          <Link className="btn" to={PATHS.home}>Về trang chủ</Link>
          <Link className="btn btn-outline" to={PATHS.products}>Xem sản phẩm</Link>
        </p>
      </div>
    </main>
  );
}

// Đường dẫn không khớp trang nào: link .html của bản cũ thì chuyển sang trang mới, còn lại là 404
export default function CatchAll() {
  const { pathname, search, hash } = useLocation();
  const target = legacyTarget(pathname, search);
  if (target) return <Navigate to={target + hash} replace />;
  return <NotFoundPage />;
}
