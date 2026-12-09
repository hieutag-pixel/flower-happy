// Middleware xử lý lỗi tập trung
const fs = require('fs');
const path = require('path');

// Giao diện React đã build (client/dist)
const REACT_UI = path.join(__dirname, '..', '..', '..', 'client', 'dist');
const REACT_INDEX = path.join(REACT_UI, 'index.html');

// Đường dẫn sai: trang web (không phải API) thì trả giao diện React để React hiện trang 404 cho người xem,
// API và file (ảnh, js...) vẫn trả JSON 404.
const notFound = (req, res) => {
  if (req.method === 'GET' && !req.originalUrl.startsWith('/api') && req.accepts('html')) {
    if (fs.existsSync(REACT_INDEX)) return res.status(404).sendFile(REACT_INDEX);
    return res
      .status(404)
      .type('html')
      .send('<meta charset="utf-8"><p>Chưa có giao diện. Chạy <b>npm run build</b> trong thư mục <b>client</b> rồi tải lại trang.</p>');
  }
  res.status(404).json({ success: false, message: `Không tìm thấy đường dẫn ${req.originalUrl}` });
};

// Tên tiếng Việt của các trường hay gặp, dùng khi Mongoose trả câu báo lỗi mặc định bằng tiếng Anh
const FIELD_VI = {
  name: 'Tên', title: 'Tiêu đề', slug: 'Đường dẫn', code: 'Mã', email: 'Email', phone: 'Số điện thoại',
  originalPrice: 'Giá gốc', salePrice: 'Giá khuyến mãi', price: 'Giá', stock: 'Tồn kho', stemStock: 'Số cành tồn',
  pricePerStem: 'Giá mỗi cành', basePrice: 'Phí kiểu dáng', value: 'Giá trị giảm', maxDiscount: 'Giảm tối đa',
  minOrder: 'Đơn tối thiểu', maxUsage: 'Số lượt tối đa', perUserLimit: 'Số lần mỗi tài khoản', startDate: 'Ngày bắt đầu',
  endDate: 'Ngày kết thúc', status: 'Trạng thái', paymentStatus: 'Trạng thái thanh toán', type: 'Loại', rating: 'Số sao',
  hex: 'Mã màu', quantity: 'Số lượng', flower: 'Hoa', color: 'Màu sắc',
};
const fieldVi = (path) => FIELD_VI[String(path || '').split('.').pop()] || `Trường "${path}"`;

// Câu tiếng Anh mặc định của Mongoose -> tiếng Việt. Câu tiếng Việt viết sẵn trong model thì giữ nguyên
// (trang khách dựa vào chữ trong câu, VD "điện thoại", "email", để tô đỏ đúng ô nhập).
const viMessage = (e) => {
  if (e.name === 'CastError') return `${fieldVi(e.path)} không hợp lệ`;
  if (!/^Path `|is not a valid enum value|validation failed/.test(e.message)) return e.message;
  if (e.kind === 'required') return `Thiếu ${fieldVi(e.path).toLowerCase()}`;
  if (e.kind === 'min') return `${fieldVi(e.path)} quá nhỏ`;
  if (e.kind === 'max') return `${fieldVi(e.path)} quá lớn`;
  if (e.kind === 'maxlength') return `${fieldVi(e.path)} quá dài`;
  return `${fieldVi(e.path)} không hợp lệ`;
};
const DUP_VI = { slug: 'Tên/tiêu đề này đã có, vui lòng đặt tên khác', code: 'Mã này đã có', email: 'Email đã được sử dụng', name: 'Tên này đã có' };

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Lỗi máy chủ';

  if (err.name === 'ValidationError') {
    status = 400;
    message = [...new Set(Object.values(err.errors).map(viMessage))].join(', '); // bỏ câu lặp
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Mã (ID) không hợp lệ';
  } else if (err.code === 11000) {
    status = 400;
    const key = Object.keys(err.keyValue || err.keyPattern || {})[0];
    message = DUP_VI[key] || `${fieldVi(key)} đã tồn tại`;
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    status = 400;
    message = 'Ảnh quá lớn (tối đa 5MB)';
  }

  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message });
};

module.exports = { notFound, errorHandler, REACT_UI, REACT_INDEX };
