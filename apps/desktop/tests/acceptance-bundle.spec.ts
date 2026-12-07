import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire, isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';

it('loads the acceptance renderer from the desktop CommonJS bundle', async () => {
  const root = path.resolve(import.meta.dirname, '..');
  const outDir = await mkdtemp(path.join(tmpdir(), 'desktop-acceptance-'));
  try {
    await build({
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
          entry: path.join(
            import.meta.dirname,
            'fixtures/acceptance-bundle.ts',
          ),
          formats: ['cjs'],
          fileName: () => 'acceptance.cjs',
        },
        rolldownOptions: { external: isBuiltin },
      },
    });

    const bundled = createRequire(import.meta.url)(
      path.join(outDir, 'acceptance.cjs'),
    );
    expect(bundled.renderAcceptanceSuite).toBeTypeOf('function');
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
});
