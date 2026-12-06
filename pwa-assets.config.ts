import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Gera os ícones PNG (64, 192, 512, maskable, apple-touch) a partir de public/icone.svg.
// Rodar de novo só se o desenho mudar: npx pwa-assets-generator
export default defineConfig({
  preset: minimal2023Preset,
  images: ['public/icone.svg'],
})
