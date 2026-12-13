import { builtinModules } from 'node:module';
import {
  privateModelImports,
  retiredJsonImports,
  tests,
} from '../../eslint.config.mjs';
import standardConfig from '../../tools/eslint/standard-project.mjs';

export default [
  ...standardConfig,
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
              regex: '^@evidence/api(?:$|/(?!delivery$))',
              message: 'Import only @evidence/api/delivery.',
            },
          ],
        },
      ],
    },
  },
];
