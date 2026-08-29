import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // Preserve the browser's Host header (like nginx does in production) so
      // the backend's same-origin check accepts dev-server logins.
      '/api': { target: 'http://127.0.0.1:3001', changeOrigin: false },
    },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
