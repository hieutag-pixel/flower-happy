import { Link } from 'react-router-dom';
import Icon from '../Icon.jsx';
import { PATHS } from '../../paths.js';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="cols">
          <div className="footer-brand">
            <Link to={PATHS.home} className="footer-logo"><img src="/images/logotrang.png" alt="Flowers Happy" /></Link>
            <p>Tiệm hoa tươi gửi trọn yêu thương trong từng đoá hoa. Thiết kế theo yêu cầu, giao nhanh trong ngày.</p>
            <p className="pay-label">Thanh toán</p>
            <ul className="pay-list">
              <li>COD</li>
              <li>Chuyển khoản</li>
              <li>VNPay</li>
            </ul>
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
            <h4>Hỗ trợ khách hàng</h4>
            <Link to={PATHS.orders}>Theo dõi đơn hàng</Link>
            <Link to={PATHS.account}>Tài khoản của tôi</Link>
            <Link to={PATHS.cart}>Giỏ hàng</Link>
            <Link to={PATHS.compare}>So sánh sản phẩm</Link>
            <Link to={PATHS.posts}>Bài viết</Link>
          </div>
          <div>
            <h4>Liên hệ</h4>
            <ul className="contact">
              {/* Địa chỉ minh hoạ cho đồ án (khu Quận 12 cũ, ghi theo tên phường sau sáp nhập 1/7/2025) */}
              <li><Icon name="mapPin" /><span>25 Nguyễn Ảnh Thủ, Phường Trung Mỹ Tây, TP. Hồ Chí Minh</span></li>
              <li><Icon name="phone" /><a href="tel:0379543397">Hotline: 0379 543 397</a></li>
              <li><Icon name="mail" /><a href="mailto:flowershappy8989@gmail.com">flowershappy8989@gmail.com</a></li>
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
