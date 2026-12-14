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
import { AcpInstallerService } from './acpInstallerService';
import { createAcpLaunchResolver } from './acpLaunchResolver';
import { registryTarget, type RegistryEntry } from './acpRegistrySchema';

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
    binary: {
      [target]: {
        cmd: './agent',
        archive: 'https://source.test/agent.zip',
        sha256: 'a'.repeat(64),
      },
    },
    npx: { package: '@test/agent@2', args: ['--acp'] },
    uvx: { package: 'test-agent==2', args: ['--acp'] },
  },
};

it('prefers managed binary, then npx and uvx, exposing their readiness', async () => {
  const installer = new AcpInstallerService(root, fetch, target);
  const npx = await executable(path.join(root, 'npx'));
  const uvx = await executable(path.join(root, 'uvx'));
  const installed = {
    [entry.id]: {
      version: '1.0.0',
      target,
      cmd: './agent',
      installedAt: new Date().toISOString(),
    },
  };
  const resolver = createAcpLaunchResolver({
    installer,
    installed,
    inherited: { PATH: root },
    platform: 'linux',
  });
  expect(await resolver.registry(entry)).toMatchObject({
    distributionKind: 'binary',
    canInstall: true,
    installStatus: 'not-installed',
  });
  const command = await executable(
    path.join(root, 'acp-agents', entry.id, '1.0.0', 'agent'),
  );
  expect(await resolver.registry(entry)).toMatchObject({
    installStatus: 'installed',
    installedVersion: '1.0.0',
    updateAvailable: true,
    launch: { command },
  });
  await rm(command);
  expect(
    await resolver.registry({
      ...entry,
      distribution: { ...entry.distribution, binary: undefined },
    }),
  ).toMatchObject({
    distributionKind: 'npx',
    installStatus: 'runnable',
    launch: { command: npx, args: ['-y', '@test/agent@2', '--acp'] },
  });
  expect(
    await resolver.registry({
      ...entry,
      distribution: { uvx: entry.distribution.uvx },
    }),
  ).toMatchObject({
    distributionKind: 'uvx',
    installStatus: 'runnable',
    launch: { command: uvx, args: ['test-agent==2', '--acp'] },
  });
  expect(await resolver.registry({ ...entry, distribution: {} })).toMatchObject(
    { installStatus: 'unsupported-platform' },
  );
  expect(registryTarget('win32', 'arm64')).toBe('windows-aarch64');
  expect(registryTarget('freebsd', 'x64')).toBeUndefined();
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
  const installer = new AcpInstallerService(root, fetch, 'windows-x86_64');
  const resolver = createAcpLaunchResolver({
    installer,
    installed: {},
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
});
