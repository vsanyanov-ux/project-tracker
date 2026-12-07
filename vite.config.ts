import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: '0.0.0.0',
    port: 5173,
    open: true,
    proxy: {
      '/api/deepseek': {
        target: 'https://api.deepseek.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/deepseek/, ''),
      },
      '/api/aitunnel': {
        target: 'https://api.aitunnel.ru',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/aitunnel/, ''),
      },
      '^/api/(health|sync|projects|clients|deals)': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})

