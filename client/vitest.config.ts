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
    // happy-dom (not 'node'): useOnlineStatus.test.ts needs window/navigator. It's a superset
    // for everything else here too -- the existing pure-logic sync tests don't touch anything
    // happy-dom lacks, so this is a safe default for the whole suite.
    environment: 'happy-dom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    clearMocks: true,
    setupFiles: ['./vitest.setup.ts'],
  },
})
