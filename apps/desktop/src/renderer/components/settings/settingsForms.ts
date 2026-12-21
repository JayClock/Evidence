import { z } from 'zod';
import type {
  AcpAgentProfile,
  AiConfigStatus,
  AiThinkingLevel,
  CustomProviderEndpoint,
} from '@evidence/desktop-contracts/aiConfig';
import {
  customAcpProfileSchema,
  customEndpointSchema,
  modelSelectionSchema,
  providerKeySchema,
} from '@evidence/desktop-contracts/aiConfigSchema';

export const builtinSettingsSchema = modelSelectionSchema
  .extend({
    apiKeys: z.record(z.string(), z.string().optional()),
  })
  .superRefine(({ providerId, apiKeys }, context) => {
    if (!providerKeySchema.safeParse(apiKeys[providerId] ?? '').success) {
      context.addIssue({
        code: 'custom',
        path: ['apiKeys', providerId],
        message: '请输入有效的 API Key。',
      });
    }
  });
export type BuiltinSettingsValues = z.input<typeof builtinSettingsSchema>;

export function builtinSettingsDefaults(
  status: AiConfigStatus | null,
): BuiltinSettingsValues {
  const providerId = status?.activeProviderId ?? 'openai';
  const apiKeys: BuiltinSettingsValues['apiKeys'] = { [providerId]: '' };
  for (const credential of status?.providerCredentials ?? []) {
    apiKeys[credential.providerId] = '';
  }
  return {
    providerId,
    modelId: status?.activeModelId ?? '',
    thinkingLevel: status?.thinkingLevel,
    apiKeys,
  };
}

export const customEndpointFormSchema = customEndpointSchema.extend({
  id: z.string().trim().pipe(customEndpointSchema.shape.id),
  modelIds: z
    .string()
    .transform((text) =>
      text
        .split(/[,，]/)
        .map((id) => id.trim())
        .filter(Boolean),
    )
    .pipe(customEndpointSchema.shape.modelIds),
  apiKey: providerKeySchema,
});
export type CustomEndpointValues = z.input<typeof customEndpointFormSchema>;

export function customEndpointDefaults(
  endpoint: CustomProviderEndpoint | null,
): CustomEndpointValues {
  return {
    id: endpoint?.id ?? '',
    name: endpoint?.name ?? '',
    baseURL: endpoint?.baseURL ?? '',
    api: endpoint?.api ?? 'openai-completions',
    modelIds: endpoint?.modelIds.join(', ') ?? '',
    apiKey: '',
  };
}

export const externalSettingsSchema = customAcpProfileSchema.extend({
  args: z
    .string()
    .transform((text) => text.split(/\r?\n/).filter(Boolean))
    .pipe(customAcpProfileSchema.shape.args.unwrap()),
  env: z.string().transform((text, context) => {
    const entries: [string, string][] = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      if (!/^[A-Za-z_][A-Za-z0-9_]*=/.test(line)) {
        context.addIssue({
          code: 'custom',
          message: '每行使用 NAME=value 格式。',
        });
        return z.NEVER;
      }
      const equals = line.indexOf('=');
      entries.push([line.slice(0, equals), line.slice(equals + 1)]);
    }
    const parsed = customAcpProfileSchema.shape.env.safeParse(
      entries.length ? Object.fromEntries(entries) : undefined,
    );
    if (parsed.success) return parsed.data;
    context.addIssue({ code: 'custom', message: '请输入有效的环境变量。' });
    return z.NEVER;
  }),
});
export type ExternalSettingsValues = z.input<typeof externalSettingsSchema>;
export type ExternalSettingsProfile = z.output<typeof externalSettingsSchema>;

export function externalSettingsDefaults(
  profile?: AcpAgentProfile,
): ExternalSettingsValues {
  return {
    name: profile?.name ?? '',
    command: profile?.command ?? '',
    args: profile?.args?.join('\n') ?? '',
    env: '',
    supportsMcpPassthrough: profile?.supportsMcpPassthrough ?? true,
  };
}

export function modelThinkingLevel(
  available: readonly AiThinkingLevel[],
  preferred: AiThinkingLevel = 'off',
) {
  return available.includes(preferred) ? preferred : available[0];
}
