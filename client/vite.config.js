import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend Express (cd backend && npm run dev)
const BACKEND = 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Khi dev: API và ảnh admin tải lên lấy từ Express.
    // Ảnh có sẵn (logo, sản phẩm, loại hoa) nằm ở client/public/images, Vite phục vụ trực tiếp.
    proxy: {
      '/api': BACKEND,
      '/uploads': BACKEND,
    },
  },
});
