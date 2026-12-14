import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// En `vite preview` (Railway) el backend no está en 127.0.0.1:8080, así que el
// destino del proxy /api se configura con API_PROXY_TARGET.
const apiProxyTarget = process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:8080'

// Dominios con los que se puede abrir `vite preview`: el público que Railway asigna
// al servicio, el de su comprobación de salud y, si hace falta, otros en
// PREVIEW_ALLOWED_HOSTS separados por comas.
const previewAllowedHosts = [
  process.env.RAILWAY_PUBLIC_DOMAIN,
  process.env.RAILWAY_ENVIRONMENT ? 'healthcheck.railway.app' : undefined,
  ...(process.env.PREVIEW_ALLOWED_HOSTS ?? '').split(','),
].map((host) => host?.trim()).filter((host): host is string => Boolean(host))

// En el modo demo (npm run build:demo) las rutas son relativas para publicarla en cualquier
// carpeta de un alojamiento estático (p. ej. GitHub Pages).
export default defineConfig(({ mode }) => ({
  base: mode === 'demo' ? './' : '/',
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 8000,
    strictPort: true,
    proxy: {
      // xfwd: el backend recibe la IP de cada dispositivo (en la wifi, cada uno con su cupo de peticiones).
      '/api': { target: 'http://127.0.0.1:8080', xfwd: true },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 8000,
    strictPort: true,
    allowedHosts: previewAllowedHosts,
    proxy: {
      '/api': { target: apiProxyTarget, changeOrigin: true },
    },
  },
}))
