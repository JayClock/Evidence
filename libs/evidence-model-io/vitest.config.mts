import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/libs/evidence-model-io',
  resolve: {
    conditions: ['@evidence/source'],
  },
  ssr: {
    resolve: {
      conditions: ['@evidence/source', 'node', 'import', 'default'],
    },
  },
  test: {
    server: { deps: { inline: [/@evidence\//] } },
    name: 'evidence-model-io',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8' as const,
    },
  },
}));
