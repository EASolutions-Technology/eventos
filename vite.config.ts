/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// No modo demonstração (`vite --mode demo`), os módulos de dados trocam por versões em memória.
const demo = ['auth', 'familias', 'config', 'importar', 'presentes', 'ingressos', 'eventos', 'cadastro', 'modoPresentes'].map((m) => ({
  find: new RegExp(`^(.*)/data/${m}$`),
  replacement: `$1/data/${m}.demo`,
}))

export default defineConfig(({ mode }) => {
  if (mode === 'production' && !process.env.VITEST && !loadEnv(mode, process.cwd(), 'VITE_').VITE_FIREBASE_PROJECT_ID) {
    console.warn('[aviso] Faltam as chaves do Firebase (.env.local): o site gerado nao vai conseguir salvar nem ler dados. Veja docs/publicacao.md.')
  }
  return {
  plugins: [
    react(),
    // O service worker só guarda o "casco" do app. Firestore e login sempre vão à rede.
    ...(process.env.VITEST
      ? []
      : [
          VitePWA({
            registerType: 'autoUpdate',
            injectRegister: 'script-defer',
            includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icone.svg'],
            manifest: {
              name: 'Alisson e Thais',
              short_name: 'Alisson & Thais',
              description: 'Confirmação de presença, presentes e ingresso do casamento.',
              lang: 'pt-BR',
              id: './',
              scope: './',
              start_url: './',
              display: 'standalone',
              categories: ['lifestyle', 'events'],
              theme_color: '#284b3c',
              background_color: '#f5f1e8',
              shortcuts: [
                { name: 'Área dos noivos', short_name: 'Painel', url: './#/painel/presenca', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
                { name: 'Portaria', short_name: 'Portaria', url: './#/portaria', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
              ],
              icons: [
                { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
                { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
                { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
                { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
              ],
            },
            workbox: {
              cleanupOutdatedCaches: true,
              skipWaiting: true,
              clientsClaim: true,
              globPatterns: ['**/*.{html,css,js,svg,png,ico,woff2}'],
              // painel e portaria (exceljs, leitor de QR) não precisam ser baixados na instalação do convidado
              globIgnores: ['**/Painel-*.js', '**/Portaria-*.js', '**/exceljs-*.js', '**/zxing-*.js'],
              navigateFallback: 'index.html',
              // login do Firebase servido pelo próprio domínio (vercel.json): nunca responder com o app
              navigateFallbackDenylist: [/^\/__\//],
              runtimeCaching: [
                {
                  urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/assets\/(Painel|Portaria|exceljs|zxing)-.*\.js$/.test(url.pathname),
                  handler: 'StaleWhileRevalidate',
                  options: { cacheName: 'painel-portaria' },
                },
                {
                  urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\//,
                  handler: 'StaleWhileRevalidate',
                  options: { cacheName: 'fontes' },
                },
              ],
            },
            devOptions: { enabled: false },
          }),
        ]),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/exceljs')) return 'exceljs'
          if (id.includes('node_modules/@zxing')) return 'zxing'
        },
      },
    },
  },
  resolve: { alias: mode === 'demo' ? demo : [] },
  base: './',
  test: {
    globals: true,
    // o emulador do Firestore demora para responder quando a máquina está ocupada
    hookTimeout: 60_000,
    testTimeout: 30_000,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/domain/**/*.test.ts', 'tests/ui/**/*.test.tsx', 'tests/rules/**/*.test.ts'],
  },
}
})
