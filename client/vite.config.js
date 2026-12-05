import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend Express (cd backend && npm run dev)
// Dùng 127.0.0.1 thay cho localhost: trên Windows "localhost" có thể thử IPv6 (::1) trước rồi mới tới IPv4.
const BACKEND = 'http://127.0.0.1:5000';

// Khi proxy không gọi được backend, ghi rõ lý do ra terminal của Vite:
// ECONNREFUSED = backend đang tắt hoặc đang khởi động lại; ECONNRESET = kết nối bị đóng giữa chừng.
const toBackend = {
  target: BACKEND,
  configure(proxy) {
    proxy.on('error', (err, req) => {
      const time = new Date().toLocaleTimeString('vi-VN');
      console.warn(`[proxy ${time}] ${req.method} ${req.url} -> ${err.code || err.message}`);
    });
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Khi dev: API và ảnh admin tải lên lấy từ Express.
    // Ảnh có sẵn (logo, sản phẩm, loại hoa) nằm ở client/public/images, Vite phục vụ trực tiếp.
    proxy: {
      '/api': toBackend,
      '/uploads': toBackend,
    },
  },
});
