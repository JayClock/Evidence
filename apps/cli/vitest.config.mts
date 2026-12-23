import { defineConfig, mergeConfig } from 'vitest/config';
import { nodeConfig } from '../../vitest.shared.mjs';

export default mergeConfig(
  nodeConfig,
  defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../node_modules/.vite/apps/cli',
    test: {
      name: 'cli',
      // E2E cases can launch several CLI processes in sequence.
      testTimeout: 20_000,
    },
  }),
);
