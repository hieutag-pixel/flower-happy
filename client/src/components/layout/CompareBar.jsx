// Thanh "Đã chọn N sản phẩm để so sánh" ở đáy màn hình, ẩn ở chính trang So sánh
import { Link, useLocation } from 'react-router-dom';
import { useCompare } from '../../context/CompareContext.jsx';
import { PATHS } from '../../paths.js';

export default function CompareBar() {
  const { ids, clear } = useCompare();
  const { pathname } = useLocation();
  if (!ids.length || pathname === PATHS.compare) return null;
  return (
    <div className="compare-bar">
      <span>Đã chọn {ids.length} sản phẩm để so sánh</span>
      <Link className="btn btn-sm" to={PATHS.compare}>So sánh ngay</Link>
      <button type="button" className="compare-clear" aria-label="Bỏ chọn tất cả" title="Bỏ chọn tất cả" onClick={clear}>×</button>
    </div>
  );
}
