import { defineConfig, mergeConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { baseConfig } from '../../vitest.shared.mjs';

// Keep the renderer and store tests in one jsdom project; jsdom also provides
// the Node APIs used by the store tests.
export default mergeConfig(
  baseConfig,
  defineConfig({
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
    },
  }),
);
