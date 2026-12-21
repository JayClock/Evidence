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
const root = 'libs/desktop/native/src/';
const catalog = root + 'projects/projectCatalog.ts';
const launchResolver = root + 'ai/acp/launchResolver.ts';
const main = 'apps/desktop/src/main/main.ts';
test('only main can name Native entries, including type and lazy imports', () => {
  for (const part of ['config', 'projects', 'ai', 'mcp']) {
    const pkg = "'@evidence/desktop-native/" + part + "'";
    checkSource(main, 'import {value as local} from ' + pkg);
    for (const file of [
      renderer,
      'apps/desktop/src/preload/index.ts',
      'libs/desktop/feature-story/src/index.ts',
      'libs/desktop/contracts/src/index.ts',
      catalog,
    ]) {
      for (const source of [
        'import type {T} from ' + pkg,
        'export {value} from ' + pkg,
        'type T = import(' + pkg + ').T',
        'import(' + pkg + ')',
        'require(' + pkg + ')',
      ])
        assert.throws(() => checkSource(file, source), /Native entry/);
    }
  }
  for (const path of ['', '/src/config/index.ts', '/mcp/bridgeRuntime'])
    assert.throws(
      () =>
        checkSource(
          main,
          "import {x} from '@evidence/desktop-native" + path + "'",
        ),
      /Native entry/,
    );
  assert.throws(
    () =>
      checkSource(
        renderer,
        "import '../../../../libs/desktop/native/src/config/index.js'",
      ),
    /private Native/,
  );
});
test('checks the original symbol and file before allowing access to host capabilities', () => {
  const config = root + 'config/index.ts';
  const registration = root + 'mcp/clientRegistration.ts';
  checkSource(
    config,
    "export {createLocalConfig} from '@evidence/runtime/native'",
  );
  checkSource(
    catalog.replaceAll('/', String.fromCharCode(92)),
    "import {isDraft as test} from '@evidence/runtime/native'",
  );
  checkSource(
    catalog,
    "import {workspacePaths as paths} from '@evidence/model-io'",
  );
  checkSource(catalog, "import {createLocalConfig} from '../config/index.js'");
  checkSource(
    registration,
    "import {writeFileAtomically} from '@evidence/model-io'",
  );
  checkSource(
    root + 'ai/aiConfiguration.ts',
    "import type {AgentLaunchSelection} from '@evidence/runtime/native'",
  );
  checkSource(
    renderer,
    "import type {EditorSnapshot} from '@evidence/model-session'",
  );
  checkSource(
    main,
    "import {createRuntimeRpcClient, type RuntimeEvent} from '@evidence/runtime/rpc'",
  );
  assert.throws(
    () =>
      checkSource(
        main,
        "import {createRuntimeRpcServer as createRuntimeRpcClient} from '@evidence/runtime/rpc'",
      ),
    /unauthorized member of @evidence\/runtime\/rpc/,
  );
  for (const [file, source] of [
    [main, "import {isDraft} from '@evidence/runtime/native'"],
    [main, "import * as rpc from '@evidence/runtime/rpc'"],
    [renderer, "import {createRuntimeRpcClient} from '@evidence/runtime/rpc'"],
    [main, "import type {T} from '@evidence/model-io'"],
    [
      config,
      "export {createStarterModels as createLocalConfig} from '@evidence/runtime/native'",
    ],
    [
      catalog,
      "import type {AgentLaunchSelection} from '@evidence/runtime/native'",
    ],
    [
      catalog,
      "import {writeFileAtomically as workspacePaths} from '@evidence/model-io'",
    ],
    [catalog, "export * from '@evidence/runtime/native'"],
    [catalog, "import * as runtime from '@evidence/runtime/native'"],
    [catalog, "import('@evidence/model-io')"],
    [catalog, "require('@evidence/runtime/native')"],
    [catalog, "import '../ai/acp/installer.js'"],
    [catalog, "import '../config/private.js'"],
    [catalog, "import('node:fs')"],
    [catalog, "require('fs/promises')"],
    [registration, "import {commitModelDirectory} from '@evidence/model-io'"],
    [registration, "import {isDraft} from '@evidence/runtime/native'"],
    [registration, "import '@evidence/mcp'"],
    [registration, "import '@evidence/mcp/tools'"],
    [registration, "import * as bridge from '@evidence/mcp/bridge'"],
    [registration, "import {session} from '@evidence/model-session/private'"],
    [registration, "import '@evidence/runtime'"],
    [registration, "import '../config/index.js'"],
  ])
    assert.throws(() => checkSource(file, source), undefined, source);
});
test('limits ACP filesystem access to named executable probes in the resolver', () => {
  const probe = `
    import { constants } from 'node:fs';
    import { access, stat as inspect } from 'node:fs/promises';
    async function isExecutable(command: string) {
      await access(command, constants.X_OK);
      return (await inspect(command)).isFile();
    }
  `;
  checkSource(launchResolver, probe);
  for (const file of [
    root + 'ai/acp/localFiles.ts',
    root + 'ai/acp/registry.ts',
  ])
    assert.throws(() => checkSource(file, probe), /direct filesystem access/);
  checkSource(
    root + 'mcp/clientRegistration.ts',
    "import {realpath} from 'node:fs/promises'",
  );
});

test('rejects ACP filesystem access outside the resolver allowlist', () => {
  for (const source of [
    "import {readFile} from 'node:fs/promises'",
    "import {stat, writeFile as access} from 'node:fs/promises'",
    "import {stat} from 'node:fs'",
    "import {constants} from 'node:fs/promises'",
    "import {stat} from 'fs/promises'",
    "import {constants} from 'node:fs/private'",
    "import * as fs from 'node:fs/promises'",
    "import fs, {constants} from 'node:fs'",
    "import {} from 'node:fs'",
    "import 'node:fs/promises'",
    "export {stat} from 'node:fs/promises'",
    "export * as fs from 'node:fs'",
    "type Probe = typeof import('node:fs')",
    "import fs = require('node:fs/promises')",
    "await import('node:fs/promises')",
    'await import(moduleName)',
    "require('fs/promises')",
    "module.require('fs/promises')",
    "process.getBuiltinModule('fs')",
    "process['getBuiltinModule']('node:fs/promises')",
    "import {createRequire} from 'node:module'",
    "import {workspacePaths} from '@evidence/model-io'",
    "import {writeFileAtomically} from '@evidence/model-io'",
  ])
    for (const file of [launchResolver, root + 'ai/acp/registry.ts'])
      assert.throws(
        () => checkSource(file, source),
        /direct filesystem access|unauthorized member|unresolved dynamic module|use named imports/,
        source,
      );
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
