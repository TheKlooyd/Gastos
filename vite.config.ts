import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    VitePWA({
      disable: mode === 'android',
      injectRegister: false,
      registerType: 'prompt',
      includeAssets: ['gastos.svg', 'icons/*.png'],
      manifest: {
        id: './',
        name: 'Gastos · Finanzas compartidas',
        short_name: 'Gastos',
        description: 'Tus cuentas y movimientos compartidos en un solo lugar.',
        lang: 'es-CO',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f5f8f5',
        theme_color: '#f5f8f5',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cacheId: 'gastos',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false,
        globPatterns: ['**/*.{js,css,html,woff2}'],
        // Solo precache de archivos estáticos. Auth y REST nunca se cachean.
        runtimeCaching: [],
        navigateFallback: 'index.html',
      },
    }),
  ],
  build: { target: 'es2022' },
}))
