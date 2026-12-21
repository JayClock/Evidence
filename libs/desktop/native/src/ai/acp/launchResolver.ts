/* eslint-disable no-restricted-imports -- ACP runtime probing is process-local executable discovery. */
import { constants } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import type { AcpLaunchSpec } from '@evidence/agent';
import type { AcpRegistryRuntime } from '@evidence/desktop-contracts/aiConfig';
import { isInternalEnv } from '@evidence/desktop-contracts/aiConfigSchema';
import {
  isProviderEnv,
  registryTarget,
  type AgentSettings,
  type RegistryEntry,
} from './registrySchema.js';

const isLangfuseEnv = (name: string) => /^LANGFUSE_/i.test(name);
const readyFile = (file: string, executable = false) =>
  access(file, executable ? constants.X_OK : constants.R_OK)
    .then(() => stat(file))
    .then(
      (info) => info.isFile(),
      () => false,
    );
const runtimeHints = {
  npx: '缺少 npx，请安装 Node.js。',
  uvx: '缺少 uvx，请安装 uv。',
} satisfies Record<AcpRegistryRuntime, string>;

// Probe each runtime once per status snapshot. A subsequent status read can
// detect a newly installed runtime without restarting Evidence.
export function createAcpLaunchResolver({
  platform = process.platform,
  inherited = process.env,
}: {
  platform?: NodeJS.Platform;
  inherited?: NodeJS.ProcessEnv;
} = {}) {
  const win = platform === 'win32';
  const inheritedPath = Object.entries(inherited).find(
    ([name]) => name.toUpperCase() === 'PATH',
  )?.[1];
  const dirs = [
    ...new Set([
      ...(inheritedPath ?? '').split(path.delimiter).filter(path.isAbsolute),
      ...(win
        ? []
        : [
            path.join(homedir(), '.local/bin'),
            path.join(homedir(), '.volta/bin'),
            '/opt/homebrew/bin',
            '/usr/local/bin',
            '/usr/bin',
            '/bin',
          ]),
    ]),
  ];
  const makeEnv = (
    overrides: Record<string, string> | undefined,
    remote: boolean,
  ): NodeJS.ProcessEnv => {
    const env = Object.fromEntries(
      Object.entries(inherited).filter(
        ([name]) =>
          !isInternalEnv(name) &&
          !isProviderEnv(name) &&
          !isLangfuseEnv(name) &&
          name.toUpperCase() !== 'PATH',
      ),
    );
    env.PATH = dirs.join(path.delimiter);
    for (const [name, value] of Object.entries(overrides ?? {})) {
      if (
        isInternalEnv(name) ||
        (remote &&
          (name.toUpperCase() === 'PATH' ||
            isProviderEnv(name) ||
            isLangfuseEnv(name)))
      )
        continue;
      if (win) {
        const prior = Object.keys(env).find(
          (key) => key.toUpperCase() === name.toUpperCase(),
        );
        if (prior) delete env[prior];
      }
      env[name] = value;
    }
    return env;
  };
  const locations = (command: string) =>
    path.isAbsolute(command)
      ? [command]
      : /[/\\]/.test(command)
        ? []
        : dirs.map((dir) => path.join(dir, command));
  const find = async (requested: string, allowScript: boolean) => {
    for (const base of locations(requested)) {
      const suffixes =
        win && !path.extname(base)
          ? allowScript
            ? ['.exe', '.com', '.js', '.mjs', '.cjs']
            : ['.exe', '.com']
          : [''];
      for (const suffix of suffixes) {
        const command = `${base}${suffix}`;
        const script = win && allowScript && /\.(?:c|m)?js$/i.test(command);
        if (win && !script && !/\.(?:exe|com)$/i.test(command)) continue;
        if (await readyFile(command, !script)) return { command, script };
      }
    }
    return undefined;
  };
  const nodeShim = (
    command: string,
    args: string[],
    env: NodeJS.ProcessEnv,
  ): AcpLaunchSpec => ({
    command: process.execPath,
    args: [command, ...args],
    env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
  });
  const detectRuntime = async (runtime: 'npx' | 'uvx') => {
    const native = await find(runtime, false);
    if (native || !win || runtime !== 'npx') return native;
    // npm's Windows shim is a batch file. Invoke its JS entry directly to
    // avoid cmd.exe interpreting manifest-supplied arguments as shell syntax.
    for (const shim of locations('npx.cmd')) {
      const command = path.join(
        path.dirname(shim),
        'node_modules',
        'npm',
        'bin',
        'npx-cli.js',
      );
      if ((await readyFile(shim)) && (await readyFile(command))) {
        return { command, script: true };
      }
    }
    return undefined;
  };
  const runtimes = new Map<'npx' | 'uvx', ReturnType<typeof detectRuntime>>();
  const runtimeFor = (kind: 'npx' | 'uvx') => {
    let probe = runtimes.get(kind);
    if (!probe) {
      probe = detectRuntime(kind);
      runtimes.set(kind, probe);
    }
    return probe;
  };

  return {
    async custom(
      profile: AgentSettings['custom'],
      overrides?: Record<string, string>,
    ) {
      const executable = profile && (await find(profile.command, true));
      if (!executable) return undefined;
      const env = makeEnv(overrides, false);
      return executable.script
        ? nodeShim(executable.command, profile.args ?? [], env)
        : { command: executable.command, args: profile.args, env };
    },
    async registry(
      { distribution, repository }: RegistryEntry,
      selected?: AcpRegistryRuntime,
    ): Promise<RegistryLaunch> {
      const runtimes = selected ? [selected] : (['npx', 'uvx'] as const);
      const missing: string[] = [];
      for (const kind of runtimes) {
        const dist = distribution[kind];
        if (!dist) continue;
        const runtime = await runtimeFor(kind);
        if (!runtime) {
          missing.push(runtimeHints[kind]);
          continue;
        }
        const args = [
          ...(kind === 'npx' ? ['-y'] : []),
          dist.package,
          ...(dist.args ?? []),
        ];
        const env = makeEnv(dist.env, true);
        return {
          registryRuntime: kind,
          launch: runtime.script
            ? nodeShim(runtime.command, args, env)
            : { command: runtime.command, args, env },
        };
      }
      if (missing.length) return { launchHint: missing.join(' ') };
      if (selected)
        return { launchHint: `目录已不再提供 ${selected} 启动方式。` };
      const target = registryTarget(platform);
      if (target && distribution.binary?.[target])
        return {
          launchHint: repository
            ? '请参阅官方安装说明，再配置自定义 CLI 命令。'
            : '已有兼容的本地程序时，请配置自定义 CLI 命令。',
        };
      return { launchHint: '目录未提供适用于当前平台的启动方式。' };
    },
  };
}

type RegistryLaunch =
  | {
      registryRuntime: AcpRegistryRuntime;
      launch: AcpLaunchSpec;
      launchHint?: never;
    }
  | { registryRuntime?: never; launch?: never; launchHint: string };
