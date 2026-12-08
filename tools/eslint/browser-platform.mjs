/**
 * The browser projects stay off the Node platform.
 *
 * `@nx/enforce-module-boundaries` checks npm packages against the project
 * graph and workspace projects against their tags, but Node builtins are
 * neither: `node:fs` is not an external node, so a renderer import of it
 * passed every rule. This block closes that gap.
 *
 * It also keeps Node packages a browser library may consume on their
 * browser-safe entries. A project-level rule cannot see a subpath, so the
 * package root stays restricted here: `…/delivery` and `…/browser` have
 * module graphs that never reach disk. Node-only delivery packages have no
 * browser entry; the separate acceptance compiler is safe at its root.
 */

import { resolve } from 'node:path';
import {
  desktopModelEditors,
  editorWriteImports,
  privateModelImports,
  retiredJsonImports,
  tests,
} from '../../eslint.config.mjs';

/** Node packages that ship a browser-safe entry and may be imported from one. */
const NODE_PACKAGES_WITH_BROWSER_ENTRY = [
  '@evidence-poc/evidence-api',
  '@evidence-poc/evidence-agent',
  '@evidence-poc/evidence-mcp',
  '@evidence-poc/evidence-mcp/cli',
];

const NODE_ONLY_DELIVERY = [
  '@evidence-poc/evidence-acceptance',
  '@evidence-poc/evidence-acceptance/commands',
  '@evidence-poc/evidence-acceptance/runner',
  '@evidence-poc/evidence-delivery-pipeline',
];

const restrictedImports = (modelImports) => ({
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          group: ['node:*', 'fs', 'path', 'child_process', 'os', 'stream'],
          message:
            'This project is tagged platform:browser. Ask the process over IPC instead of importing a Node builtin; the renderer bundle cannot resolve it.',
        },
        ...modelImports,
      ],
      paths: [
        ...retiredJsonImports,
        ...NODE_PACKAGES_WITH_BROWSER_ENTRY.map((name) => ({
          name,
          message:
            'Import the browser-safe subpath (`…/delivery` or `…/browser`). The package root re-exports Node-only modules.',
        })),
        ...NODE_ONLY_DELIVERY.map((name) => ({
          name,
          message:
            'Use @evidence-poc/evidence-acceptance-compiler for pure projections or call desktop services over IPC for Node-only delivery.',
        })),
      ],
    },
  ],
});

export default [
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: restrictedImports(privateModelImports),
  },
  {
    basePath: resolve(import.meta.dirname, '../..'),
    files: desktopModelEditors,
    ignores: tests,
    rules: restrictedImports([...privateModelImports, editorWriteImports]),
  },
];
