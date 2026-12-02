// Middleware xử lý lỗi tập trung
const path = require('path');

// Trang web (không phải API) gõ sai đường dẫn -> trả trang 404 cho người xem, API vẫn trả JSON
const notFound = (req, res) => {
  if (req.method === 'GET' && !req.originalUrl.startsWith('/api') && req.accepts('html')) {
    return res.status(404).sendFile(path.join(__dirname, '..', '..', '..', 'frontend', '404.html'));
  }
  res.status(404).json({ success: false, message: `Không tìm thấy đường dẫn ${req.originalUrl}` });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Lỗi máy chủ';

  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Mã (ID) không hợp lệ';
  } else if (err.code === 11000) {
    status = 400;
    message = `Giá trị đã tồn tại: ${Object.keys(err.keyValue || {}).join(', ')}`;
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    status = 400;
    message = 'Ảnh quá lớn (tối đa 5MB)';
  }

  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message });
};

module.exports = { notFound, errorHandler };
