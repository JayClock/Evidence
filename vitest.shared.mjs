import { defineConfig, mergeConfig } from 'vitest/config';

export const baseConfig = defineConfig({
  test: {
    watch: false,
    globals: true,
    reporters: ['default'],
    coverage: {
      reportsDirectory: './test-output/vitest/coverage',
      provider: 'v8',
    },
  },
});

const nodeConditions = ['@evidence/source', 'node', 'import', 'default'];

export const nodeConfig = mergeConfig(
  baseConfig,
  defineConfig({
    resolve: { conditions: nodeConditions },
    ssr: { resolve: { conditions: nodeConditions } },
    test: {
      server: { deps: { inline: [/@evidence\//] } },
      environment: 'node',
      include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    },
  }),
);

export const reactConfig = mergeConfig(
  baseConfig,
  defineConfig({
    resolve: { conditions: ['@evidence/source', 'module', 'browser'] },
    test: {
      environment: 'jsdom',
      setupFiles: ['../testing/vitest.setup.ts'],
      include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    },
  }),
);
