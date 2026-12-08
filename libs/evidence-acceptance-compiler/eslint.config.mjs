import { builtinModules } from 'node:module';
import baseConfig, {
  privateModelImports,
  retiredJsonImports,
  tests,
} from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    files: ['src/**/*.ts'],
    ignores: tests,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: retiredJsonImports,
          patterns: [
            ...privateModelImports,
            {
              group: ['node:*', ...builtinModules],
              message: 'The acceptance compiler must be browser-safe.',
            },
            {
              regex: '^@evidence-poc/evidence-api(?:$|/(?!delivery$))',
              message: 'Import only @evidence-poc/evidence-api/delivery.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.json'],
    rules: {
      '@nx/dependency-checks': [
        'error',
        {
          ignoredFiles: [
            '{projectRoot}/eslint.config.{js,cjs,mjs,ts,cts,mts}',
            '{projectRoot}/vitest.config.{js,ts,mjs,mts}',
          ],
        },
      ],
    },
    languageOptions: {
      parser: await import('jsonc-eslint-parser'),
    },
  },
  {
    ignores: ['**/out-tsc'],
  },
];
