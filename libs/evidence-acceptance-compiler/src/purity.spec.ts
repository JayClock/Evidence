import { builtinModules } from 'node:module';
import { fileURLToPath } from 'node:url';

import { build } from 'vite';

it('bundles the package without Node built-ins', async () => {
  const builtins = new Set(builtinModules);

  await build({
    configFile: false,
    logLevel: 'silent',
    resolve: {
      conditions: ['@evidence/source', 'module', 'browser'],
    },
    plugins: [
      {
        name: 'reject-node-builtins',
        enforce: 'pre',
        resolveId(id) {
          if (id.startsWith('node:') || builtins.has(id)) {
            throw new Error(`Acceptance compiler imports Node built-in: ${id}`);
          }
        },
      },
    ],
    build: {
      write: false,
      minify: false,
      lib: {
        entry: Object.fromEntries(
          [
            'index',
            'implementation/index',
            'products/index',
            'verification/index',
            'extensions',
          ].map((entry) => [
            entry,
            fileURLToPath(new URL(`./${entry}.ts`, import.meta.url)),
          ]),
        ),
        formats: ['es'],
      },
    },
  });
});
