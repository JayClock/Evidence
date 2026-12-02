import { constants } from 'node:fs';
import { access } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import {
  BUILTIN_AGENT_ID,
  CUSTOM_AGENT_ID,
  type AcpAgentLaunchInput,
  type AcpAgentProfile,
} from '@evidence-poc/desktop-contracts/aiConfig';
import type { AcpLaunchSpec } from '@evidence-poc/evidence-agent';

const internalEnv =
  /^(EVIDENCE_(?:PI|MCP)_|PI_CODING_AGENT_DIR$|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/i;
const providerEnv = /(?:_API_KEY$|^ANTHROPIC_(?:AUTH|OAUTH)_TOKEN$)/i;
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((value) => !value.includes('\0'));
export const externalProfileSchema = z
  .object({
    name: text(120),
    command: text(4096),
    args: z
      .array(
        z
          .string()
          .max(16_384)
          .refine((value) => !value.includes('\0')),
      )
      .max(100)
      .optional(),
    supportsMcpPassthrough: z.boolean(),
  })
  .strict();
const userEnv = z.record(
  z
    .string()
    .regex(/^[A-Za-z_][A-Za-z_0-9]*$/)
    .refine((name) => !internalEnv.test(name)),
  z
    .string()
    .max(16_384)
    .refine((value) => !value.includes('\0')),
);
export const selectAgentSchema = z
  .object({
    agentId: text(100),
    profile: externalProfileSchema
      .extend({ env: userEnv.optional() })
      .strict()
      .optional(),
  })
  .strict();
export const agentSettingsSchema = z
  .object({
    activeAgentId: text(100),
    custom: externalProfileSchema.optional(),
  })
  .strict();
export type AgentSettings = z.infer<typeof agentSettingsSchema>;
export const ACP_ENV_CREDENTIAL = 'external/custom-env';

const presets: AcpAgentProfile[] = [
  {
    id: BUILTIN_AGENT_ID,
    name: '内置 Pi',
    kind: 'builtin',
    supportsMcpPassthrough: true,
  },
  {
    id: 'claude',
    name: 'Claude Code',
    kind: 'external',
    command: 'claude-agent-acp',
    supportsMcpPassthrough: true,
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    kind: 'external',
    command: 'codex-acp',
    supportsMcpPassthrough: true,
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    kind: 'external',
    command: 'opencode',
    args: ['acp'],
    supportsMcpPassthrough: true,
  },
];

export const profilesFor = (settings: AgentSettings): AcpAgentProfile[] => [
  ...presets,
  {
    id: CUSTOM_AGENT_ID,
    name: '自定义命令',
    kind: 'external',
    supportsMcpPassthrough: true,
    ...settings.custom,
  },
];

export const readCustomEnv = (value?: string): Record<string, string> =>
  value ? userEnv.parse(JSON.parse(value)) : {};

const searchPath = () => {
  const inherited = Object.entries(process.env).find(
    ([name]) => name.toUpperCase() === 'PATH',
  )?.[1];
  return [
    ...(inherited ?? '').split(path.delimiter).filter(path.isAbsolute),
    ...(process.platform === 'win32'
      ? []
      : [
          path.join(homedir(), '.local/bin'),
          path.join(homedir(), '.volta/bin'),
          path.join(homedir(), '.opencode/bin'),
          '/opt/homebrew/bin',
          '/usr/local/bin',
          '/usr/bin',
          '/bin',
        ]),
  ];
};

const npmEntries: Record<string, string> = {
  'claude-agent-acp': '@agentclientprotocol/claude-agent-acp/dist/index.js',
  'codex-acp': '@zed-industries/codex-acp/bin/codex-acp.js',
};

export async function externalLaunch(
  profile: Pick<AcpAgentLaunchInput, 'args'> & { command?: string },
  overrides: Record<string, string> = {},
): Promise<AcpLaunchSpec | undefined> {
  if (!profile.command) return undefined;
  const dirs = searchPath();
  const requested = profile.command;
  const hasPath = path.isAbsolute(requested);
  if (!hasPath && /[/\\]/.test(requested)) return undefined;
  const win = process.platform === 'win32';
  const suffixes =
    win && !path.extname(requested)
      ? ['.exe', '.com', '.js', '.mjs', '.cjs']
      : [''];
  const candidates = (
    hasPath ? [requested] : dirs.map((dir) => path.join(dir, requested))
  ).flatMap((base) => {
    const bin = suffixes.map((suffix) => `${base}${suffix}`);
    const entry = npmEntries[path.basename(base)];
    if (win && entry)
      bin.push(path.join(path.dirname(base), 'node_modules', entry));
    return bin;
  });
  for (const command of candidates) {
    const script = win && /\.(?:c|m)?js$/i.test(command);
    if (win && !script && !/\.(?:exe|com)$/i.test(command)) continue;
    if (
      !(await access(command, script ? constants.R_OK : constants.X_OK).then(
        () => true,
        () => false,
      ))
    )
      continue;
    const env = Object.fromEntries(
      Object.entries(process.env).filter(
        ([name]) =>
          !internalEnv.test(name) &&
          !providerEnv.test(name) &&
          name.toUpperCase() !== 'PATH',
      ),
    );
    env.PATH = dirs.join(path.delimiter);
    Object.assign(env, overrides);
    return script
      ? {
          command: process.execPath,
          args: [command, ...(profile.args ?? [])],
          env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
        }
      : { command, args: profile.args, env };
  }
  return undefined;
}
