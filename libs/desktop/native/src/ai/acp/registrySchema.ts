import { z } from 'zod';

export const isInternalEnv = (name: string) =>
  /^(EVIDENCE_|PI_CODING_AGENT_DIR$|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/i.test(
    name,
  );
export const isProviderEnv = (name: string) =>
  /(?:_API_KEY$|^ANTHROPIC_.*_TOKEN$)/i.test(name);
const noNul = (value: string) => !value.includes('\0');
const text = (max: number) => z.string().trim().min(1).max(max).refine(noNul);
const args = z.array(z.string().max(16_384).refine(noNul)).max(100).optional();
const envName = z.string().regex(/^[A-Za-z_][A-Za-z_0-9]*$/);
const envValue = z.string().max(16_384).refine(noNul);
const userEnv = z.record(
  envName.refine((name) => !isInternalEnv(name)),
  envValue,
);
const registryEnv = z.record(envName, envValue).optional();
const externalProfile = z.strictObject({
  name: text(120),
  command: text(4096),
  args,
  supportsMcpPassthrough: z.boolean(),
});
export const selectAgentSchema = z.strictObject({
  agentId: text(100),
  profile: externalProfile.extend({ env: userEnv.optional() }).optional(),
});
export const agentSettingsSchema = z.strictObject({
  activeAgentId: text(100),
  custom: externalProfile.optional(),
});
export type AgentSettings = z.infer<typeof agentSettingsSchema>;
export const ACP_ENV_CREDENTIAL = 'external/custom-env';
export const readCustomEnv = (value?: string): Record<string, string> =>
  value ? userEnv.parse(JSON.parse(value)) : {};

export function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
const httpsUrl = text(4096).refine(isHttpsUrl);
const reservedFile =
  /^(?:con|conin\$|conout\$|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i;
const safeComponent = (value: string) =>
  !reservedFile.test(value) && !/[. ]$/.test(value);
export function safeArchivePath(value: string) {
  return (
    value.length <= 4096 &&
    !value.startsWith('/') &&
    !/[\\:<>"|?*]/.test(value) &&
    !Array.from(value).some((char) => char.charCodeAt(0) < 32) &&
    value
      .split('/')
      .every((part) => part === '' || part === '.' || safeComponent(part))
  );
}
export const registryAgentId = z
  .string()
  .max(100)
  .regex(/^[a-z0-9][a-z0-9_-]*$/)
  .refine(
    (id) =>
      safeComponent(id) &&
      !['builtin', 'custom', 'constructor', 'prototype'].includes(id),
  );
const version = z
  .string()
  .max(128)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._+-]*$/)
  .refine(safeComponent);
const binaryLaunch = {
  cmd: text(4096)
    .transform((cmd) => cmd.replaceAll('\\', '/'))
    .refine(safeArchivePath),
  args,
  env: registryEnv,
};
const binary = z.object({
  archive: httpsUrl,
  // Some upstream releases omit this; they remain visible but are not installable.
  sha256: z
    .string()
    .regex(/^[a-f\d]{64}$/i)
    .optional(),
  ...binaryLaunch,
});
const npx = z.object({
  package: z
    .string()
    .max(512)
    .regex(/^(?:@[\w.-]+\/)?[a-z0-9][\w.-]*(?:@[\w.+~-]+)?$/i),
  args,
  env: registryEnv,
});
const uvx = npx.extend({
  package: z
    .string()
    .max(512)
    .regex(/^[a-z0-9][\w.-]*(?:\[[\w.,-]+\])?(?:(?:==|@)[\w.+!~-]+)?$/i),
});
export const registryEntrySchema = z.object({
  id: registryAgentId,
  name: text(120),
  version,
  description: text(4096).optional(),
  license: text(256).optional(),
  repository: httpsUrl.optional(),
  icon: httpsUrl.optional(),
  distribution: z.object({
    binary: z.record(z.string(), binary).optional(),
    npx: npx.optional(),
    uvx: uvx.optional(),
  }),
});
export type RegistryEntry = z.infer<typeof registryEntrySchema>;
export const registryDocumentSchema = z.object({
  version: text(128),
  agents: z.array(z.unknown()).max(5000),
});
export const registryCacheSchema = z.object({
  fetchedAt: z.iso.datetime(),
  etag: z.string().max(1024).optional(),
  registryVersion: text(128),
  agents: z.array(registryEntrySchema).max(5000),
});
export const installedAgentsSchema = z.record(
  registryAgentId,
  z.object({
    ...binaryLaunch,
    version,
    target: text(64),
    installedAt: z.iso.datetime(),
  }),
);
export type InstalledAgents = z.infer<typeof installedAgentsSchema>;

export function registryTarget(
  platform = process.platform,
  arch: string = process.arch,
) {
  const os = platform === 'win32' ? 'windows' : platform;
  if (!['windows', 'darwin', 'linux'].includes(os)) return undefined;
  if (arch === 'arm64') return `${os}-aarch64`;
  if (arch === 'x64') return `${os}-x86_64`;
  return undefined;
}
