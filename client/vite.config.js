import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend Express (cd backend && npm run dev)
const BACKEND = 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Khi dev: API, ảnh có sẵn (frontend/images) và ảnh admin tải lên đều lấy từ Express
    proxy: {
      '/api': BACKEND,
      '/images': BACKEND,
      '/uploads': BACKEND,
    },
  },
});
