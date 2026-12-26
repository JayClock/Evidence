import { z } from 'zod';
import type {
  AiConfigStatus,
  AiThinkingLevel,
  CustomProviderEndpoint,
} from '@evidence/desktop-contracts/aiConfig';
import {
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

export function modelThinkingLevel(
  available: readonly AiThinkingLevel[],
  preferred: AiThinkingLevel = 'off',
) {
  return available.includes(preferred) ? preferred : available[0];
}
