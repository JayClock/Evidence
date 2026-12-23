import { defineConfig } from 'vitest/config';
import { nodeConfig } from '../../vitest.shared.mjs';

export default defineConfig({
  ...nodeConfig,
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/libs/evidence-evals',
  test: {
    ...nodeConfig.test,
    name: '@evidence/evals',
    include: ['src/**/*.spec.ts'],
  },
});
