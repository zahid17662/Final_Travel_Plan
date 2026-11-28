import { defineConfig } from 'vitest/config'
import path from 'node:path'

// Deliberately separate from vite.config.ts: that config wires up Figma Make's
// dev-server-only plugins (proxying, HTML injection, HMR fallbacks), none of
// which matter for running plain TS/TSX unit tests and would only slow them down.
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    clearMocks: true,
  },
})
