import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  root: import.meta.dirname,
  resolve: {
    conditions: ['@evidence/source'],
  },
  cacheDir: '../../node_modules/.vite/libs/evidence-canvas-interaction',
  test: {
    name: '@evidence/canvas-interaction',
    watch: false,
    globals: true,
    environment: 'node',
    setupFiles: ['tests/setupRouting.ts'],
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
