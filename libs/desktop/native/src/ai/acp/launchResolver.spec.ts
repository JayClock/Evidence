import {
  chmod,
  mkdir,
  mkdtemp,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createAcpLaunchResolver } from './launchResolver.js';
import { registryTarget, type RegistryEntry } from './registrySchema.js';

let root: string;
beforeEach(async () => {
  root = await realpath(await mkdtemp(path.join(tmpdir(), 'acp-launch-')));
});
afterEach(() => rm(root, { recursive: true, force: true }));
async function executable(file: string) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, 'fixture');
  await chmod(file, 0o755);
  return file;
}
const target = 'linux-x86_64';
const entry: RegistryEntry = {
  id: 'test-agent',
  name: 'Agent',
  version: '2.0.0',
  distribution: {
    binary: { [target]: {} },
    npx: { package: '@test/agent@2', args: ['--acp'] },
    uvx: { package: 'test-agent==2', args: ['--acp'] },
  },
};

it('takes npx or the confirmed uvx launch when an entry also declares a binary', async () => {
  const npx = await executable(path.join(root, 'npx.exe'));
  const uvx = await executable(path.join(root, 'uvx.exe'));
  const options = { inherited: { PATH: root }, platform: 'win32' } as const;
  const resolver = createAcpLaunchResolver(options);
  expect(await resolver.registry(entry)).toMatchObject({
    registryRuntime: 'npx',
    launch: { command: npx, args: ['-y', '@test/agent@2', '--acp'] },
  });
  expect(await resolver.registry(entry, 'uvx')).toMatchObject({
    registryRuntime: 'uvx',
    launch: { command: uvx, args: ['test-agent==2', '--acp'] },
  });
  await rm(npx);
  const refreshed = createAcpLaunchResolver(options);
  expect(await refreshed.registry(entry)).toMatchObject({
    registryRuntime: 'uvx',
  });
  expect(await refreshed.registry(entry, 'npx')).toEqual({
    launchHint: '缺少 npx，请安装 Node.js。',
  });
});

it('reports missing runtimes and binary-only instructions without constructing a binary launch', async () => {
  const resolver = createAcpLaunchResolver({
    inherited: { PATH: root },
    platform: 'win32',
  });
  expect(await resolver.registry(entry)).toEqual({
    launchHint: '缺少 npx，请安装 Node.js。 缺少 uvx，请安装 uv。',
  });
  expect(
    await resolver.registry({
      ...entry,
      distribution: { uvx: entry.distribution.uvx },
    }),
  ).toEqual({ launchHint: '缺少 uvx，请安装 uv。' });
  const binaryOnly = {
    ...entry,
    distribution: { binary: { [registryTarget('win32')!]: {} } },
  };
  expect(await resolver.registry(binaryOnly)).toEqual({
    launchHint: '已有兼容的本地程序时，请配置自定义 CLI 命令。',
  });
  expect(
    await resolver.registry({
      ...binaryOnly,
      repository: 'https://fixture.test/official',
    }),
  ).toEqual({ launchHint: '请参阅官方安装说明，再配置自定义 CLI 命令。' });
  expect(
    await resolver.registry({
      ...entry,
      distribution: { binary: entry.distribution.binary },
    }),
  ).toEqual({ launchHint: '目录未提供适用于当前平台的启动方式。' });
});

it('runs the Windows npm shim without a shell and filters inherited and remote environment values', async () => {
  await executable(path.join(root, 'npx.cmd'));
  const command = await executable(
    path.join(root, 'node_modules', 'npm', 'bin', 'npx-cli.js'),
  );
  const blocked = {
    EVIDENCE_PI_PRIVATE: 'private',
    EVIDENCE_MCP_BRIDGE: 'private',
    NODE_OPTIONS: 'private',
    PI_CODING_AGENT_DIR: 'private',
    ELECTRON_RUN_AS_NODE: 'private',
    ANTHROPIC_AUTH_TOKEN: 'private',
    OPENAI_API_KEY: 'private',
    LANGFUSE_SECRET_KEY: 'private',
  };
  const resolver = createAcpLaunchResolver({
    platform: 'win32',
    inherited: { ...blocked, Path: root, HOME: root },
  });
  const result = await resolver.registry({
    ...entry,
    distribution: {
      npx: {
        ...entry.distribution.npx!,
        env: { ...blocked, path: 'other', SAFE_FLAG: 'yes' },
      },
    },
  });
  expect(result.launch).toEqual({
    command: process.execPath,
    args: [command, '-y', '@test/agent@2', '--acp'],
    env: {
      PATH: root,
      HOME: root,
      SAFE_FLAG: 'yes',
      ELECTRON_RUN_AS_NODE: '1',
    },
  });
  const custom = await resolver.custom(
    { command, name: 'Custom', supportsMcpPassthrough: false },
    { OPENAI_API_KEY: 'user supplied' },
  );
  expect(custom?.env?.OPENAI_API_KEY).toBe('user supplied');
  expect(custom?.env?.NODE_OPTIONS).toBeUndefined();
  expect(custom?.env?.LANGFUSE_SECRET_KEY).toBeUndefined();
  const batch = {
    name: 'Batch',
    command: path.join(root, 'npx.cmd'),
    supportsMcpPassthrough: false,
  };
  expect(await resolver.custom(batch)).toBeUndefined();
});
