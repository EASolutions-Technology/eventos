/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// No modo demonstração (`vite --mode demo`), os módulos de dados trocam por versões em memória.
const demo = ['auth', 'familias', 'config', 'importar', 'presentes'].map((m) => ({
  find: new RegExp(`^(.*)/data/${m}$`),
  replacement: `$1/data/${m}.demo`,
}))

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: { alias: mode === 'demo' ? demo : [] },
  base: './',
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/domain/**/*.test.ts', 'tests/ui/**/*.test.tsx', 'tests/rules/**/*.test.ts'],
  },
}))
