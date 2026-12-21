// Bảng BANNER: 3 ảnh chạy vòng ở đầu trang chủ (quảng bá shop, sản phẩm mới, sản phẩm bán chạy).
// Admin chỉ sửa ảnh, đường dẫn khi bấm, tên và ẩn/hiện; không thêm, không xoá.
// Banner rộng bằng phần nội dung: ảnh 2400 x 1040 (gấp đôi khung 1200 x 520), trang quản trị kiểm tra tỉ lệ trước khi tải lên.
const mongoose = require('mongoose');

// Đường dẫn trong web ("/san-pham?sort=best") hoặc link ngoài đầy đủ ("https://...")
const URL_PATTERN = /^(\/(?!\/)|https?:\/\/)\S*$/i;

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Thiếu tên banner'], trim: true, maxlength: [100, 'Tên banner tối đa 100 ký tự'] }, // dùng làm chữ thay thế cho ảnh
    image: { type: String, required: [true, 'Thiếu ảnh banner'], trim: true },
    url: {
      type: String,
      required: [true, 'Thiếu đường dẫn'],
      trim: true,
      match: [URL_PATTERN, 'Đường dẫn phải bắt đầu bằng / (trang trong web) hoặc http:// / https://'],
    },
    order: { type: Number, default: 0 }, // thứ tự chạy
    status: { type: Boolean, default: true }, // false = ẩn khỏi trang chủ
  },
  { timestamps: true }
);

// 3 banner mặc định, tạo khi bảng còn trống (xem utils/migrate.js)
bannerSchema.statics.DEFAULTS = [
  { order: 1, title: 'Không ai giận một cành hoa', image: '/images/banners/banner-quang-ba-shop.jpg', url: '/san-pham' },
  { order: 2, title: 'Hoa mới về tuần này', image: '/images/banners/banner-san-pham-moi.jpg', url: '/san-pham?sort=newest' },
  { order: 3, title: 'Top hoa bán chạy', image: '/images/banners/banner-ban-chay.jpg', url: '/san-pham?sort=best' },
];

module.exports = mongoose.model('Banner', bannerSchema);
