// Điểm khởi động server Flower Happy
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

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

// API
app.use('/api', apiRoutes);
app.use('/api', notFound);

// Ảnh admin upload
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// ===== Giao diện =====
// Bản React (thư mục client, build bằng "npm run build" trong client -> client/dist).
// Có client/dist thì phục vụ bản React; chưa build, hoặc đặt FRONTEND=old trong .env, thì phục vụ bản HTML cũ (frontend).
const ROOT = path.join(__dirname, '..', '..');
const OLD_UI = path.join(ROOT, 'frontend');
const REACT_UI = path.join(ROOT, 'client', 'dist');
const REACT_INDEX = path.join(REACT_UI, 'index.html');
const useReact = process.env.FRONTEND !== 'old' && fs.existsSync(REACT_INDEX);

if (useReact) {
  // Ảnh sản phẩm, loại hoa, logo vẫn nằm ở frontend/images (dùng chung, không chép sang client)
  app.use('/images', express.static(path.join(OLD_UI, 'images')));
  app.use(express.static(REACT_UI, { index: false }));
  // React Router: mọi đường dẫn trang (/san-pham/..., /admin/..., cả link .html cũ) trả về index.html,
  // React tự chọn trang hoặc hiện trang 404. Đường dẫn file (có đuôi như .js, .png) không có thì vẫn báo 404.
  app.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) || !req.accepts('html')) return next();
    const ext = path.extname(req.path);
    if (ext && ext !== '.html') return next();
    res.sendFile(REACT_INDEX);
  });
} else {
  app.use(express.static(OLD_UI));
}

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🌸 Flower Happy đang chạy tại: http://localhost:${PORT}`);
    console.log(`   Giao diện:                 ${useReact ? 'bản React (client/dist)' : 'bản HTML cũ (frontend)'}`);
    console.log(`   Trang quản trị:            http://localhost:${PORT}${useReact ? '/admin/dang-nhap' : '/admin/login.html'}`);
  });
});
