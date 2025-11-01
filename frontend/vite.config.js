import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/query': {
        target: 'http://localhost:8005',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api\/query/, ''),
      },
      '/api/ingest': {
        target: 'http://localhost:8001',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api\/ingest/, ''),
      },
    },
  },
});