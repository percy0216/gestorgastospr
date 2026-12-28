import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** "vite build --mode app" deja las pantallas dentro de la app de Android, que no usa service worker. */
export default defineConfig(({ mode }) => ({
  build: mode === 'app' ? { outDir: 'android/app/src/main/assets/web', emptyOutDir: true } : {},
  define: {
    __VERSION__: JSON.stringify(
      new Date().toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    ),
  },
  plugins: [
    react(),
    tailwindcss(),
    mode !== 'app' && VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false, // se registra en main.tsx
      injectManifest: {
        // Incluye el lector de comprobantes, para que funcione sin conexión.
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,gz}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        id: '/',
        name: 'Mis gastos',
        short_name: 'Mis gastos',
        description: 'Registra tus gastos compartiendo el comprobante de Yape, BBVA o Interbank.',
        lang: 'es-PE',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#2b36d9',
        background_color: '#2b36d9',
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        share_target: {
          action: '/compartir',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'comprobante', accept: ['image/*'] }] },
        },
      },
    }),
  ],
}))
