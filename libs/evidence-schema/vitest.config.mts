import { defineConfig, mergeConfig } from 'vitest/config';
import { baseConfig, nodeConfig } from '../../vitest.shared.mjs';

export default mergeConfig(
  baseConfig,
  defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../node_modules/.vite/libs/evidence-schema',
    resolve: nodeConfig.resolve,
    test: {
      name: 'evidence-schema',
      environment: 'node',
      include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    },
  }),
);
