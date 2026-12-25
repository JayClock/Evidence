import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { baseConfig } from '../../vitest.shared.mjs';

// These suites launch the staged CLI from dist/cli-host.
const hostSpecs = [
  'src/main/cliHost.spec.ts',
  'src/main/projectIpc.spec.ts',
  'src/main/workspaceQueries.spec.ts',
];

export default mergeConfig(
  baseConfig,
  defineConfig({
    root: import.meta.dirname,
    cacheDir: '../../node_modules/.vite/apps/desktop',
    plugins: [react()],
    resolve: {
      conditions: [
        '@evidence/source',
        'module',
        'browser',
        'development|production',
      ],
    },
    ssr: { resolve: { conditions: ['@evidence/source', 'node', 'import'] } },
    test: {
      server: { deps: { inline: [/@evidence\//] } },
      testTimeout: process.env.CI ? 30_000 : 15_000,
      projects: [
        {
          extends: true,
          test: {
            name: 'desktop-unit',
            environment: 'jsdom',
            include: [
              'src/renderer/**/*.spec.{ts,tsx}',
              'src/main/**/*.spec.ts',
              'tests/**/*.spec.ts',
            ],
            exclude: [...configDefaults.exclude, ...hostSpecs],
            setupFiles: [
              '../../libs/evidence-canvas-interaction/tests/setupRouting.ts',
              'src/renderer/test-setup.ts',
              '../../libs/desktop/testing/vitest.setup.ts',
            ],
            sequence: { setupFiles: 'list' },
          },
        },
        {
          extends: true,
          test: {
            name: 'desktop-host',
            environment: 'node',
            include: hostSpecs,
          },
        },
      ],
    },
  }),
);
