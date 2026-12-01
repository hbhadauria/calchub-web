import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/calchub-web/',
  plugins: [
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['app-icon.png', 'icon-192.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'CalcHub — Financial Calculators',
        short_name: 'CalcHub',
        description:
          'Offline-first, 100% client-side financial calculators for SIP, EMI, FD, Lumpsum, CAGR, Tax, and Retirement. Educational purpose only.',
        start_url: '/calchub-web/',
        scope: '/calchub-web/',
        display: 'standalone',
        theme_color: '#06080E',
        background_color: '#06080E',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'app-icon.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'app-icon.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest}'],
        globIgnores: ['android-assets/**'],
        navigateFallback: '/calchub-web/index.html',
        cleanupOutdatedCaches: true
      }
    })
  ]
});
