import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire, isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';

it('validates OpenAPI from a standalone CommonJS bundle', async () => {
  const outDir = await mkdtemp(path.join(tmpdir(), 'evidence-openapi-'));
  try {
    await build({
      configFile: false,
      logLevel: 'silent',
      publicDir: false,
      resolve: { conditions: ['@evidence/source', 'module', 'node'] },
      build: {
        outDir,
        lib: {
          entry: path.join(import.meta.dirname, 'validateContract.ts'),
          formats: ['cjs'],
          fileName: () => 'validator.cjs',
        },
        rolldownOptions: { platform: 'node', external: isBuiltin },
      },
    });

    const { assertOpenApiContract }: typeof import('./validateContract.js') =
      createRequire(import.meta.url)(path.join(outDir, 'validator.cjs'));
    const contract = {
      openapi: '3.1.0',
      info: { title: 'Packaged API', version: '1' },
      paths: {},
    };
    await assertOpenApiContract(contract);
    await assertOpenApiContract([
      {
        path: 'openapi.json',
        content: JSON.stringify({
          ...contract,
          paths: { '/orders': { $ref: './paths/orders.json' } },
        }),
      },
      {
        path: 'paths/orders.json',
        content: JSON.stringify({
          get: { responses: { '200': { description: 'OK' } } },
        }),
      },
    ]);
    for (const [patch, error] of [
      [{ info: { version: '1' } }, /^OPENAPI_INVALID: .*title/],
      [
        { info: { title: 'Packaged API', version: 1 } },
        /^OPENAPI_INVALID: .*version/,
      ],
      [{ openapi: '3.0.3' }, /^OPENAPI_INVALID: .*3\.1/],
      [
        {
          components: {
            schemas: { Broken: { $ref: '#/components/schemas/Missing' } },
          },
        },
        /^OPENAPI_INVALID: .*Missing/,
      ],
    ] as const) {
      const invalid = { ...contract, ...patch };
      const original = structuredClone(invalid);
      for (const input of [
        invalid,
        [{ path: 'openapi.json', content: JSON.stringify(invalid) }],
      ])
        await expect(assertOpenApiContract(input)).rejects.toThrow(error);
      expect(invalid).toEqual(original);
    }
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});
