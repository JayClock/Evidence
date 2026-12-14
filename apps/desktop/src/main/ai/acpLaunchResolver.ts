import { constants } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import type { AcpLaunchSpec } from '@evidence/agent';
import type { AcpDistributionKind } from '@evidence/desktop-contracts/aiConfig';
import {
  managedDistribution,
  type AcpInstallerService,
} from './acpInstallerService';
import {
  isInternalEnv,
  isProviderEnv,
  type AgentSettings,
  type InstalledAgents,
  type RegistryEntry,
} from './acpRegistrySchema';

const readyFile = (file: string, mode: number) =>
  access(file, mode)
    .then(() => stat(file))
    .then(
      (info) => info.isFile(),
      () => false,
    );
const isLangfuseEnv = (name: string) => /^LANGFUSE_/i.test(name);

// Probe each runtime once per status snapshot. A subsequent status read can
// detect a newly installed runtime without restarting Evidence.
export function createAcpLaunchResolver({
  installer,
  installed,
  platform = process.platform,
  inherited = process.env,
}: {
  installer: AcpInstallerService;
  installed: InstalledAgents;
  platform?: NodeJS.Platform;
  inherited?: NodeJS.ProcessEnv;
}) {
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
        if (await readyFile(command, script ? constants.R_OK : constants.X_OK))
          return { command, script };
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
      if (
        (await readyFile(shim, constants.R_OK)) &&
        (await readyFile(command, constants.R_OK))
      ) {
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
    async registry(entry: RegistryEntry): Promise<RegistryLaunch> {
      const local = Object.hasOwn(installed, entry.id)
        ? installed[entry.id]
        : undefined;
      const diskCommand =
        local && (await installer.installedCommand(entry.id, local));
      const binary = managedDistribution(entry, installer.target);
      const canUninstall = local !== undefined;
      if (diskCommand && local)
        return {
          distributionKind: 'binary',
          installStatus: 'installed',
          canInstall: !!binary,
          canUninstall,
          installedVersion: local.version,
          updateAvailable: local.version !== entry.version,
          launch: {
            command: diskCommand,
            args: local.args,
            env: makeEnv(local.env, true),
          },
        };
      if (binary)
        return {
          distributionKind: 'binary',
          installStatus: 'not-installed',
          canInstall: true,
          canUninstall,
        };
      const { npx, uvx } = entry.distribution;
      const candidates = [
        ['npx', npx],
        ['uvx', uvx],
      ] as const;
      for (const [kind, dist] of candidates) {
        if (!dist) continue;
        const runtime = await runtimeFor(kind);
        if (!runtime) continue;
        const args = [
          ...(kind === 'npx' ? ['-y'] : []),
          dist.package,
          ...(dist.args ?? []),
        ];
        const env = makeEnv(dist.env, true);
        const launch = runtime.script
          ? nodeShim(runtime.command, args, env)
          : { command: runtime.command, args, env };
        return {
          distributionKind: kind,
          installStatus: 'runnable',
          canInstall: false,
          canUninstall,
          launch,
        };
      }
      const missing = npx ? 'npx' : uvx ? 'uvx' : undefined;
      if (missing)
        return {
          distributionKind: missing,
          installStatus: 'not-installed',
          canInstall: false,
          canUninstall,
          installHint:
            missing === 'npx'
              ? '缺少 npx，请安装 Node.js。'
              : '缺少 uvx，请安装 uv。',
        };
      const declaredBinary = installer.target
        ? entry.distribution.binary?.[installer.target]
        : undefined;
      return {
        installStatus: 'unsupported-platform',
        canInstall: false,
        canUninstall,
        distributionKind: declaredBinary ? 'binary' : undefined,
        installHint: declaredBinary
          ? declaredBinary.sha256
            ? '不支持此安装包格式或启动文件。'
            : '安装包缺少 SHA-256 摘要。'
          : '不支持当前平台',
      };
    },
  };
}

interface RegistryLaunch {
  distributionKind?: AcpDistributionKind;
  installStatus:
    | 'installed'
    | 'runnable'
    | 'not-installed'
    | 'unsupported-platform';
  installedVersion?: string;
  updateAvailable?: boolean;
  canInstall: boolean;
  canUninstall: boolean;
  installHint?: string;
  launch?: AcpLaunchSpec;
}
