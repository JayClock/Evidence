import { defineConfig, mergeConfig } from 'vitest/config';
import { nodeConfig } from '../../vitest.shared.mjs';

export default mergeConfig(
  nodeConfig,
  defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../node_modules/.vite/libs/evidence-acceptance',
    test: {
      name: 'evidence-acceptance',
    },
  }),
);
