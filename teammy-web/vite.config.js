import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Khi chạy dev, trình duyệt chỉ gọi tới localhost:5173; Vite chuyển tiếp /api và SignalR hub sang backend.
  const proxyTarget = env.VITE_PROXY_TARGET || 'http://localhost:5126'

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        '/api': { target: proxyTarget, changeOrigin: true },
        '/groupChatHub': { target: proxyTarget, changeOrigin: true, ws: true },
        '/notificationHub': { target: proxyTarget, changeOrigin: true, ws: true },
      },
    },
    build: {
      sourcemap: false,
    },
  }
})
