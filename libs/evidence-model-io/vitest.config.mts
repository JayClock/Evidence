import { defineConfig } from 'vitest/config';
import { nodeConfig } from '../../vitest.shared.mjs';

export default defineConfig({
  ...nodeConfig,
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/libs/evidence-model-io',
  resolve: { conditions: ['@evidence/source'] },
  test: {
    ...nodeConfig.test,
    name: 'evidence-model-io',
  },
});
