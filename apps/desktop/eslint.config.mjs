import nx from '@nx/eslint-plugin';
import baseConfig from '../../eslint.config.mjs';

export default [
  {
    // Local generated resources are never application source.
    ignores: [
      'out/**',
      '.vite/**',
      'dist/**',
      'node_modules/**',
      'resources/**',
    ],
  },
  ...nx.configs['flat/react'],
  ...baseConfig,
  {
    files: ['package.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          ignoredFiles: [
            '{projectRoot}/eslint.config.mjs',
            '{projectRoot}/forge.config.mjs',
            '{projectRoot}/vite.*.config.mjs',
            '{projectRoot}/vitest.config.mts',
            '{projectRoot}/scripts/**',
            '{projectRoot}/tests/**',
            '{projectRoot}/**/*.spec.{ts,tsx}',
          ],
          // Electron provides its own runtime; Vite bundles the WASM and CSS.
          // Testing Library also enters through test setup and helpers.
          ignoredDependencies: [
            '@testing-library/jest-dom',
            '@testing-library/react',
            'electron',
            'libavoid-js',
            'tw-animate-css',
            'tw-shimmer',
          ],
        },
      ],
    },
    languageOptions: { parser: await import('jsonc-eslint-parser') },
  },
];
