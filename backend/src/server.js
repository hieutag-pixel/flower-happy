// Điểm khởi động server Flower Happy
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const migrate = require('./utils/migrate');
const apiRoutes = require('./routes');
const { notFound, errorHandler, REACT_UI, REACT_INDEX } = require('./middleware/errorHandler');
const { absoluteImageUrls, baseUrl } = require('./utils/assetUrl');

if (!process.env.JWT_SECRET) {
  console.error('❌ Thiếu JWT_SECRET trong file .env (xem .env.example)');
  process.exit(1);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));
// Express 5: req.body = undefined khi request không có body -> gán {} cho an toàn
app.use((req, res, next) => {
  if (!req.body) req.body = {};
  next();
});

// API. Đường dẫn ảnh trả ra là đường dẫn tuyệt đối theo BASE_URL trong .env
app.use('/api', absoluteImageUrls, apiRoutes);
app.use('/api', notFound);

// Ảnh admin upload
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
// Ảnh có sẵn của shop (client/public/images). Bản build cũng có, nhưng khi chưa build (đang chạy dev)
// link ảnh tuyệt đối trỏ về máy chủ này vẫn mở được
app.use('/images', express.static(path.join(__dirname, '..', '..', 'client', 'public', 'images')));

// ===== Giao diện React (thư mục client, "npm run build" trong client tạo client/dist) =====
// client/dist có sẵn ảnh (chép từ client/public/images khi build), JS, CSS và index.html.
app.use(express.static(REACT_UI, { index: false }));
// React Router: mọi đường dẫn trang (/san-pham/..., /admin/..., cả link .html cũ) trả về index.html,
// React tự chọn trang hoặc hiện trang 404. Đường dẫn file (có đuôi như .js, .png) không có thì báo 404.
app.use((req, res, next) => {
  if (!['GET', 'HEAD'].includes(req.method) || !req.accepts('html')) return next();
  const ext = path.extname(req.path);
  if (ext && ext !== '.html') return next();
  if (!fs.existsSync(REACT_INDEX)) return next(); // chưa build: notFound báo cách build
  res.sendFile(REACT_INDEX);
});

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB().then(async () => {
  await migrate(); // chuyển dữ liệu cũ sang cấu trúc mới (bảng Hoa)
  const server = app.listen(PORT, () => {
    console.log(`🌸 Flower Happy đang chạy tại: http://localhost:${PORT}`);
    console.log(`   Trang quản trị:            http://localhost:${PORT}/admin/dang-nhap`);
    console.log(`   Link ảnh trong API:        ${baseUrl()}/... (BASE_URL trong .env)`);
    if (!fs.existsSync(REACT_INDEX)) {
      console.warn('⚠️  Chưa có giao diện client/dist: chạy "npm run build" trong thư mục client (hoặc "npm run dev" trong client để mở http://localhost:5173)');
    }
  });
  // Giữ kết nối rảnh lâu hơn phía gọi tới (proxy của Vite, trình duyệt). Mặc định Node đóng sau 5 giây,
  // trùng đúng lúc proxy Vite định dùng lại kết nối đó -> request rơi vào kết nối vừa đóng, Vite trả 500 rỗng.
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
});
