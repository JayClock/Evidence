import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDesktopBundle, desktopBoundary } from './desktop-bundle.mjs';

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

test('only reports writers retained in the rendered bundle', () => {
  const plugin = desktopBoundary();
  const writer = '/repo/libs/evidence-runtime/src/editor.ts';
  const module = { renderedLength: 0 };
  const bundle = { lazy: { type: 'chunk', modules: { [writer]: module } } };
  plugin.generateBundle({}, bundle);
  module.renderedLength = 1;
  assert.throws(() => plugin.generateBundle({}, bundle), /workspace writer/);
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
