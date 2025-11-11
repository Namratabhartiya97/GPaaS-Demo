import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/datasets': {
        target: 'http://localhost:8005',
        changeOrigin: true,
      },
      '/workflows': {
        target: 'http://localhost:8005',
        changeOrigin: true,
      },
      '/summarize': {
        target: 'http://localhost:8005',
        changeOrigin: true,
      },
      '/platform_assistant': {
        target: 'http://localhost:8005',
        changeOrigin: true,
      },
      '/infrastructure': {
        target: 'http://localhost:8005',
        changeOrigin: true,
      },
      '/delete_namespace': {
        target: 'http://localhost:8005',
        changeOrigin: true,
      },
      '/ingest': {
        target: 'http://localhost:8001',
        changeOrigin: true,
      },
    },
  },
});
