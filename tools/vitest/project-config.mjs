import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const workspace = fileURLToPath(new URL('../../', import.meta.url));

const testDefaults = (name) => ({
  name,
  watch: false,
  globals: true,
  reporters: ['default'],
  coverage: {
    reportsDirectory: './test-output/vitest/coverage',
    provider: 'v8',
  },
});

const libraryProject = (root, settings, name) => {
  const path = relative(workspace, root);
  const projectName = name ?? path.split(sep).slice(1).join('-');
  return defineConfig(() => {
    const { test, ...options } = settings();
    return {
      root,
      cacheDir: join(workspace, 'node_modules', '.vite', path),
      ...options,
      test: { ...testDefaults(projectName), ...test },
    };
  });
};

export const nodeProject = (root, name) =>
  libraryProject(
    root,
    () => ({
      resolve: {
        conditions: ['@evidence/source', 'node', 'import', 'default'],
      },
      ssr: {
        resolve: {
          conditions: ['@evidence/source', 'node', 'import', 'default'],
        },
      },
      test: {
        server: { deps: { inline: [/@evidence\//] } },
        environment: 'node',
        include: [
          '{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
        ],
      },
    }),
    name,
  );

export const reactProject = (root) =>
  libraryProject(root, () => ({
    plugins: [react()],
    resolve: { conditions: ['@evidence/source', 'module', 'browser'] },
    test: {
      environment: 'jsdom',
      setupFiles: ['../testing/vitest.setup.ts'],
      include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    },
  }));
