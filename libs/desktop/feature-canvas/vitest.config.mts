import { defineConfig, mergeConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { reactConfig } from '../../../vitest.shared.mjs';

export default mergeConfig(
  reactConfig,
  defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../../node_modules/.vite/libs/desktop/feature-canvas',
    plugins: [react()],
    test: {
      name: 'desktop-feature-canvas',
      setupFiles: ['../../evidence-canvas-interaction/tests/setupRouting.ts'],
    },
  }),
);
