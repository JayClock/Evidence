import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDesktopBundle } from '../scripts/desktop-bundle.mjs';

test('keeps CLI acceptance execution and rendering out of every Electron bundle', () => {
  const bundle = (id, renderedLength = 1) => ({
    lazy: { type: 'chunk', modules: { [id]: { renderedLength } } },
  });
  const compiler =
    '/repo/libs/evidence-acceptance-compiler/src/storyReadiness.ts';
  for (const id of [
    '/repo/libs/evidence-acceptance/src/runner/index.ts',
    '/repo/node_modules/@evidence/acceptance/dist/index.js',
    '/repo/node_modules/.pnpm/fixture/node_modules/@stoplight/prism-http/dist/index.js',
    '/repo/node_modules/@usebruno/lang/index.js',
  ]) {
    for (const target of ['main', 'preload', 'renderer']) {
      assert.throws(
        () => checkDesktopBundle(bundle(id), target),
        /CLI acceptance tools/,
      );
      checkDesktopBundle(bundle(id, 0), target);
      checkDesktopBundle(bundle(compiler), target);
    }
  }
});

test('fails a rendered desktop chunk containing the CLI writer', () => {
  const bundle = (name) => ({
    lazy: {
      type: 'chunk',
      modules: {
        ['/repo/libs/evidence-runtime/src/' + name + '.ts']: {
          renderedLength: 1,
        },
      },
    },
  });
  for (const name of ['native', 'localConfig', 'starterModels']) {
    checkDesktopBundle(bundle(name), 'main');
    assert.throws(() => checkDesktopBundle(bundle(name)), /workspace writer/);
    assert.throws(
      () => checkDesktopBundle(bundle(name), 'preload'),
      /workspace writer/,
    );
  }
  assert.throws(
    () => checkDesktopBundle(bundle('editor'), 'main'),
    /workspace writer/,
  );

  assert.throws(() => checkDesktopBundle(bundle('editor')), /workspace writer/);
});

test('inspects Native and Runtime modules in lazy source and dist chunks', () => {
  for (const path of [
    'desktop/native/src/ai/index.ts',
    'desktop/native/dist/mcp/index.js',
    'evidence-runtime/dist/native.js',
    'node_modules/@evidence/runtime/dist/native.js',
    'node_modules/@evidence/desktop-native/dist/config/index.js',
    'evidence-runtime/src/starterModels.ts',
    'evidence-runtime/src/rpc.ts',
    'evidence-runtime/dist/rpcTransport.js',
  ]) {
    const id = ('/repo/libs/' + path).replaceAll('/', String.fromCharCode(92));
    const bundle = {
      lazy: { type: 'chunk', modules: { [id]: { renderedLength: 5 } } },
    };
    checkDesktopBundle(bundle, 'main');
    for (const target of ['preload', 'renderer'])
      assert.throws(
        () => checkDesktopBundle(bundle, target),
        /workspace writer/,
      );
  }
});
