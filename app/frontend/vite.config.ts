import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: {
    // ponytail: dev only — perlu untuk quick tunnel (host trycloudflare.com acak).
    allowedHosts: true,
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Banyumas Kota Lama',
        short_name: 'Banyumas',
        description: 'Jalur warisan digital Kota Lama Banyumas',
        theme_color: '#1F6F54',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [], // ikon menyusul setelah aset FigCraft diekspor
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,webmanifest}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
})
