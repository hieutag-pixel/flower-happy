// Khung nhắc đăng nhập cho khách chưa đăng nhập. onLogin: chạy trước khi chuyển sang đăng nhập (ví dụ lưu lựa chọn)
import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon.jsx';
import { PATHS } from '../paths.js';

export default function GuestNotice({ text = 'Bạn đang xem với tư cách khách. Đăng nhập để thêm vào giỏ và đặt hàng.', onLogin }) {
  const { pathname, search } = useLocation();
  return (
    <div className="guest-notice">
      <Icon name="lock" />
      <span>{text}</span>
      <Link className="btn btn-sm" to={`${PATHS.login}?next=${encodeURIComponent(pathname + search)}`} onClick={onLogin}>Đăng nhập</Link>
    </div>
  );
}
