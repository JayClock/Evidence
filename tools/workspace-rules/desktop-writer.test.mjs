import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSource, checkInstall } from './desktop-writer.mjs';
import { checkDesktopBundle } from './desktop-bundle.mjs';
const renderer = 'apps/desktop/src/renderer/editor.ts';
for (const source of [
  "import {createModelSession as local} from '@evidence/model-session';local()",
  "export {applyModelPatches as change} from '@evidence/model-session'",
  "const m=await import('@evidence/runtime')",
  "require('@evidence/model-session')",
  "x['applyCommittedTurn']([])",
  "ipcMain.handle('evidence:agent:prompt',listener)",
  "import {createRuntimeHost} from '../../../libs/evidence-runtime/src/host'",
  "import * as session from '@evidence/model-session'",
  "export * from '@evidence/model-session'",
]) {
  test('forbids ' + source, () =>
    assert.throws(() => checkSource(renderer, source)),
  );
}
test('permits projection helpers and rejects the protocol importing builtins', () => {
  checkSource(
    renderer,
    "import {primaryNodeIdOf} from '@evidence/model-session'",
  );
  assert.throws(() =>
    checkSource(
      'libs/evidence-protocol/src/index.ts',
      "import('node:child_process')",
    ),
  );
  assert.throws(() =>
    checkSource('libs/evidence-protocol/src/index.ts', "require('fs')"),
  );
});
test('detects Electron in the transitive installed dependency graph', () => {
  assert.throws(
    () =>
      checkInstall(
        'cli',
        new Map([
          ['cli', { dependencies: { runtime: '*' } }],
          ['runtime', { optionalDependencies: { electron: '*' } }],
        ]),
      ),
    /electron/,
  );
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
  checkDesktopBundle(bundle('native'));
  assert.throws(() => checkDesktopBundle(bundle('editor')), /workspace writer/);
});
