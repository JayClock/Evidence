import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * One project on purpose: the root `vitest.config.mts` discovers workspace
 * configs, and react tests need jsdom while the store tests only use Node APIs
 * that stay available inside the jsdom environment.
 *
 * Workspace packages resolve through the `@evidence/source` export
 * condition, the same way `vite.*.config.mjs` and `tsconfig.base.json` do.
 */
export default defineConfig({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/desktop',
  plugins: [react()],
  resolve: {
    conditions: [
      '@evidence/source',
      'module',
      'browser',
      'development|production',
    ],
  },
  ssr: { resolve: { conditions: ['@evidence/source', 'node', 'import'] } },
  test: {
    name: '@evidence/desktop',
    server: { deps: { inline: [/@evidence\//] } },
    watch: false,
    globals: true,
    environment: 'jsdom',
    testTimeout: process.env.CI ? 30_000 : 15_000,
    include: [
      'src/renderer/**/*.spec.{ts,tsx}',
      'src/main/**/*.spec.ts',
      'tests/**/*.spec.ts',
    ],
    setupFiles: [
      '../../libs/evidence-canvas-interaction/tests/setupRouting.ts',
      'src/renderer/test-setup.ts',
      '../../libs/desktop/testing/vitest.setup.ts',
    ],
    sequence: { setupFiles: 'list' },
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
});
