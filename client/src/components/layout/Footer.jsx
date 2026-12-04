import { Link } from 'react-router-dom';
import Icon from '../Icon.jsx';
import { PATHS } from '../../paths.js';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="cols">
          <div>
            <h4>Flowers Happy</h4>
            <p>Tiệm hoa tươi gửi trọn yêu thương trong từng đoá hoa. Thiết kế theo yêu cầu, giao nhanh trong ngày.</p>
          </div>
          <div>
            <h4>Mua sắm</h4>
            <Link to={PATHS.products}>Tất cả sản phẩm</Link>
            <Link to={PATHS.custom}>Đặt hoa theo yêu cầu</Link>
            <Link to={`${PATHS.products}?category=sinh-nhat`}>Hoa sinh nhật</Link>
            <Link to={`${PATHS.products}?category=tinh-yeu`}>Hoa tình yêu</Link>
            <Link to={`${PATHS.products}?category=khai-truong`}>Hoa khai trương</Link>
          </div>
          <div>
            <h4>Liên hệ</h4>
            <ul className="contact">
              <li><Icon name="mapPin" /><span>Địa chỉ cửa hàng (cập nhật)</span></li>
              <li><Icon name="phone" /><span>Hotline (cập nhật)</span></li>
              <li><Icon name="mail" /><span>Email (cập nhật)</span></li>
            </ul>
          </div>
        </div>
        <div className="copy">
          © {new Date().getFullYear()} Flowers Happy – Dự án tốt nghiệp {/* Tải lại cả trang: CSS quản trị chỉ nạp ở trang quản trị, không lẫn vào web khách */}
          <a href={PATHS.adminLogin} className="admin-link">Quản trị</a>
        </div>
      </div>
    </footer>
  );
}
