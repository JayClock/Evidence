import { defineConfig, mergeConfig } from 'vitest/config';
import { baseConfig } from '../../vitest.shared.mjs';

export default mergeConfig(
  baseConfig,
  defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../node_modules/.vite/libs/evidence-canvas-interaction',
    resolve: { conditions: ['@evidence/source'] },
    test: {
      name: '@evidence/canvas-interaction',
      environment: 'node',
      setupFiles: ['tests/setupRouting.ts'],
      include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    },
  }),
);
