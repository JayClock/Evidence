import { defineConfig, mergeConfig } from 'vitest/config';
import { nodeConfig } from '../../vitest.shared.mjs';

export default mergeConfig(
  nodeConfig,
  defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../node_modules/.vite/libs/evidence-delivery-pipeline',
    test: {
      name: 'evidence-delivery-pipeline',
      setupFiles: ['../evidence-canvas-interaction/tests/setupRouting.ts'],
    },
  }),
);
