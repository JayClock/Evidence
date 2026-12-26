import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { BuiltinPiLaunchConfig } from '@evidence/agent';
import { starterModelAssetNames } from '@evidence/runtime/native';
import {
  handshake,
  isCurrentVersion,
  VERSION,
  type Method,
} from '@evidence/protocol';
import {
  createRuntimeRpcClient,
  type RuntimeEvent,
} from '@evidence/runtime/rpc';
import inventory from '../../delivery-resources.json';
export type { RuntimeEvent } from '@evidence/runtime/rpc';
export interface CliOptions {
  directory: string;
  executable: string;
  drafts: string;
  resolveProfiles?: (origins: string[], roles: string[]) => Promise<string>;
  resolveLaunchSpec?: (directory: string) => Promise<BuiltinPiLaunchConfig>;
  resolveSubscription?: (
    providerId: string,
  ) => ReturnType<NonNullable<BuiltinPiLaunchConfig['resolveSubscription']>>;
  environmentReady?: Promise<void>;
  onEvent?: (event: RuntimeEvent) => void;
  onExit?: (closed: Promise<void>) => void;
  buildId?: string;
}
const digest = (data: Buffer | string) =>
  createHash('sha256').update(data).digest('hex');
export async function launchCli(options: CliOptions) {
  const { directory, executable, drafts } = options;
  if (![directory, executable, drafts].every((p) => path.isAbsolute(p)))
    throw Error('INVALID_HOST_PATH');
  const file = (name: string) => readFileSync(path.join(directory, name));
  const deployment = JSON.parse(file('deployment.json').toString());
  const { buildId, ...metadata } = JSON.parse(
    file('dist/host.json').toString(),
  );
  if (
    deployment.platform !== process.platform ||
    deployment.arch !== process.arch ||
    deployment.buildId !== buildId ||
    digest(JSON.stringify(metadata)) !== buildId
  )
    throw Error('HOST_INCOMPATIBLE');
  if (!metadata.protocol || !isCurrentVersion(metadata.protocol))
    throw Error('PROTOCOL_VERSION_MISMATCH');
  for (const name of [
    'dist/cli.js',
    ...starterModelAssetNames.map((name) => `dist/starter-models/${name}`),
    'scalar/scalar.js',
    'scalar/scalar.LICENSE.txt',
    ...inventory.workflowFiles,
    ...inventory.developmentFiles,
    ...Object.values(inventory.schemaFiles).flatMap((files) =>
      files.map((file) => `schemas/${file}`),
    ),
  ])
    if (digest(file(name)) !== metadata.files[name])
      throw Error('HOST_RESOURCE_MISMATCH');
  await options.environmentReady;
  const env: NodeJS.ProcessEnv = {
    ELECTRON_RUN_AS_NODE: '1',
    EVIDENCE_DESKTOP_HOST: '1',
    EVIDENCE_DRAFTS_DIR: drafts,
    PATH: '',
  };
  for (const key of [
    'HOME',
    'USERPROFILE',
    'SystemRoot',
    'TEMP',
    'TMPDIR',
    'TMP',
    'LANG',
    'LC_ALL',
    'NODE_EXTRA_CA_CERTS',
  ])
    if (process.env[key]) env[key] = process.env[key];
  const child = spawn(
    executable,
    [path.join(directory, 'dist/cli.js'), 'app-server', '--stdio'],
    {
      env,
      cwd: directory,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore', 'ipc'],
    },
  );
  if (!child.stdin || !child.stdout) {
    child.kill();
    throw Error('CLI_PIPE_UNAVAILABLE');
  }
  const { stdin: input, stdout: output } = child;
  child.on('message', (value: unknown) => {
    if (!value || typeof value !== 'object') return;
    const { id, directory, origins, roles, subscriptionProvider } = value as {
      subscriptionProvider?: string;
      id: string;
      directory?: string;
      origins?: string[];
      roles?: string[];
    };
    if (typeof id !== 'string') return;
    const reply = (selection?: unknown) => {
      if (child.connected) child.send({ id, selection }, () => undefined);
    };
    if (typeof subscriptionProvider === 'string') {
      void Promise.resolve()
        .then(() => options.resolveSubscription?.(subscriptionProvider))
        .then(reply, () => reply());
      return;
    }
    if (Array.isArray(origins) && Array.isArray(roles)) {
      void Promise.resolve()
        .then(() => options.resolveProfiles?.(origins, roles) ?? '')
        .then(reply, () => reply());
      return;
    }
    if (typeof directory !== 'string' || !path.isAbsolute(directory)) return;
    void Promise.resolve()
      .then(() => options.resolveLaunchSpec?.(directory))
      .then(reply, () => reply());
  });
  let dead = false;
  let shuttingDown = false;
  const exit = new Promise<void>((resolve) => {
    child.once('close', () => resolve());
  });
  const rpc = createRuntimeRpcClient(output, input, {
    onEvent: options.onEvent,
    onDisconnect() {
      if (dead) return;
      dead = true;
      if (!shuttingDown) child.kill();
      options.onExit?.(exit);
    },
  });
  child.once('error', rpc.disconnect);
  child.once('close', () => rpc.disconnect());
  let supported: Method[] = ['initialize'];
  async function call(
    method: Method,
    params: unknown = {},
    signal?: AbortSignal,
  ): Promise<Record<string, unknown>> {
    if (!supported.includes(method)) throw Error('CAPABILITY_UNAVAILABLE');
    return rpc.call(method, params, signal);
  }
  try {
    supported = handshake.parse(
      await call('initialize', {
        version: VERSION,
        buildId: options.buildId ?? buildId,
      }),
    ).capabilities;
    for (const method of [
      'workspace.open',
      'workspace.close',
      'workspace.detach',
      'workspace.snapshot',
      'workspace.flush',
      'shutdown',
    ] as const)
      if (!supported.includes(method)) throw Error('HOST_INCOMPATIBLE');
  } catch (error) {
    rpc.disconnect();
    await exit;
    throw error;
  }
  return {
    call,
    pid: child.pid,
    exit,
    async shutdown() {
      if (!dead) {
        await call('shutdown');
        shuttingDown = true;
        input.end();
      }
      await exit;
    },
  };
}
