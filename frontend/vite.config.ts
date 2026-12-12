import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['apple-touch-icon-180.png', 'pwa-192.png', 'pwa-512.png'],
      manifest: {
        id: '/ella',
        name: 'Ella',
        short_name: 'Ella',
        start_url: '/ella/home',
        scope: '/',
        display: 'standalone',
        background_color: '#1f1f1f',
        theme_color: '#1f1f1f',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Cloudflare Pages 308s /index.html to /. Precaching that URL stores a
        // redirected response; Safari then rejects SPA navigations with
        // "Response served by service worker has redirections".
        navigateFallback: '/',
        navigateFallbackDenylist: [/^\/api/, /^\/login/, /^\/signup/],
        manifestTransforms: [
          (entries) => ({
            manifest: entries.map((entry) =>
              entry.url === 'index.html' || entry.url === '/index.html'
                ? { ...entry, url: '/' }
                : entry,
            ),
          }),
        ],
      },
    }),
  ],
  test: {
    // Pure unit tests import modules that pull in api.ts at load time.
    env: {
      VITE_API_BASE_URL: 'http://127.0.0.1:0',
    },
  },
})
