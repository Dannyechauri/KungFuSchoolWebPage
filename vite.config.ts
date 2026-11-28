import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// En `vite preview` (Railway) el backend no está en 127.0.0.1:8080, así que el
// destino del proxy /api se configura con API_PROXY_TARGET.
const apiProxyTarget = process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:8080'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 8000,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 8000,
    strictPort: true,
    allowedHosts: ['kungfuschoolwebpagerailway-production.up.railway.app'],
    proxy: {
      '/api': { target: apiProxyTarget, changeOrigin: true },
    },
  },
})
