import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages 주소: https://ys970425.github.io/imyong2-feedback/
export default defineConfig({
  base: '/imyong2-feedback/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: '임용고시 2차 피드백',
        short_name: '2차 피드백',
        description: '임용고시 2차 스터디용 조건 체크·시간 기록 앱',
        lang: 'ko',
        theme_color: '#F6F5F1',
        background_color: '#F6F5F1',
        display: 'standalone',
        start_url: '/imyong2-feedback/',
        scope: '/imyong2-feedback/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 365 } }
          }
        ]
      }
    })
  ]
})
