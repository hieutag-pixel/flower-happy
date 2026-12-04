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

module.exports = { notFound, errorHandler, REACT_UI, REACT_INDEX };
