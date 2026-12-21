import { z } from 'zod';
import {
  acpArgumentsSchema,
  acpText,
  customAcpProfileSchema,
  customEnvironmentSchema,
  externalProfileSchema,
  registryEnvironmentSchema,
} from '@evidence/desktop-contracts/aiConfigSchema';
export const isProviderEnv = (name: string) =>
  /(?:_API_KEY$|^ANTHROPIC_.*_TOKEN$)/i.test(name);
const registryRuntime = z.enum(['npx', 'uvx']).optional();
export const selectAgentSchema = z.strictObject({
  agentId: acpText(100),
  registryRuntime,
  profile: customAcpProfileSchema.optional(),
});
export const agentSettingsSchema = z.strictObject({
  activeAgentId: acpText(100),
  registryRuntime,
  custom: externalProfileSchema.optional(),
});
export type AgentSettings = z.infer<typeof agentSettingsSchema>;
export const ACP_ENV_CREDENTIAL = 'external/custom-env';
export const readCustomEnv = (value?: string): Record<string, string> =>
  value ? customEnvironmentSchema.parse(JSON.parse(value)) : {};

export function isHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}
const httpsUrl = acpText(4096).refine(isHttpsUrl);
const reservedFile =
  /^(?:con|conin\$|conout\$|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?:\.|$)/i;
const safeComponent = (value: string) =>
  !reservedFile.test(value) && !/[. ]$/.test(value);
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
const npx = z.object({
  package: z
    .string()
    .max(512)
    .regex(/^(?:@[\w.-]+\/)?[a-z0-9][\w.-]*(?:@[\w.+~-]+)?$/i),
  args: acpArgumentsSchema,
  env: registryEnvironmentSchema,
});
const uvx = npx.extend({
  package: z
    .string()
    .max(512)
    .regex(/^[a-z0-9][\w.-]*(?:\[[\w.,-]+\])?(?:(?:==|@)[\w.+!~-]+)?$/i),
});
export const registryEntrySchema = z.object({
  id: registryAgentId,
  name: acpText(120),
  version,
  description: acpText(4096).optional(),
  license: acpText(256).optional(),
  repository: httpsUrl.optional(),
  icon: httpsUrl.optional(),
  distribution: z.object({
    // Only platform availability is shown for binaries. Archive metadata is ignored.
    binary: z.record(z.string(), z.object({})).optional(),
    npx: npx.optional(),
    uvx: uvx.optional(),
  }),
});
export type RegistryEntry = z.infer<typeof registryEntrySchema>;
export const registryDocumentSchema = z.object({
  version: acpText(128),
  agents: z.array(z.unknown()).max(5000),
});
export const registryCacheSchema = z.object({
  fetchedAt: z.iso.datetime(),
  etag: z.string().max(1024).optional(),
  registryVersion: acpText(128),
  agents: z.array(registryEntrySchema).max(5000),
});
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
