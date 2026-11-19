/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@app': src('app'),
      '@domain': src('domain'),
      '@data': src('data'),
      '@adapters': src('adapters'),
      '@features': src('features'),
      '@ui': src('ui'),
      '@content': src('content'),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // ADR-004: service worker propio (injectManifest) para controlar offline a mano en M6.
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      // NFR-15: nunca recargar sola; la app muestra "Nueva versión, recargar".
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg'],
      manifest: {
        id: '/',
        name: 'Tabi Quest',
        short_name: 'Tabi Quest',
        description: 'Planeen juntos el viaje a Japón y vívanlo como un juego.',
        lang: 'es',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        // Skin Tradicional (T-009): papel washi y tinta índigo.
        background_color: '#ebe9e2',
        theme_color: '#223a5e',
        categories: ['travel', 'lifestyle'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      injectManifest: {
        // Incluye los woff2 latinos de Shippori Mincho (títulos offline desde la instalación).
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/lint/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/sw.ts'],
      thresholds: {
        // NFR-13 + definición de "terminado" en tasks.md
        lines: 70,
        'src/domain/**': { lines: 90, functions: 90, branches: 90, statements: 90 },
      },
    },
  },
});
