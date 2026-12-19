import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire, isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';

it('rejects the acceptance renderer in the desktop CommonJS bundle', async () => {
  const root = path.resolve(import.meta.dirname, '..');
  const require = createRequire(import.meta.url);
  const outDir = await mkdtemp(path.join(tmpdir(), 'desktop-acceptance-'));
  try {
    await expect(
      build({
        root,
        configFile: path.join(root, 'vite.main.config.mjs'),
        logLevel: 'silent',
        publicDir: false,
        // Forge adds the Node condition when building the main entries.
        resolve: { conditions: ['node'] },
        build: {
          outDir,
          minify: false,
          lib: {
            entry: require.resolve('./fixtures/acceptance-bundle.ts'),
            formats: ['cjs'],
            fileName: () => 'acceptance.cjs',
          },
          rolldownOptions: { external: isBuiltin },
        },
      }),
    ).rejects.toThrow(
      /Desktop bundled a workspace writer: .*renderDeliverables/,
    );
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});
