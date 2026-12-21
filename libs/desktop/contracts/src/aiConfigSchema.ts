import { z } from 'zod';
import { AI_ENDPOINT_APIS, AI_THINKING_LEVELS } from './aiConfig.js';

const modelId = z.string().trim().min(1).max(512);
export const providerIdSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{0,95}$/)
  .refine((value) => value !== 'constructor' && value !== 'prototype');
export const providerKeySchema = z
  .string()
  .trim()
  .max(16384)
  .refine((value) => !/[\r\n\0]/.test(value));

export function validEndpoint(value: string) {
  try {
    const url = new URL(value);
    return (
      ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

export const customEndpointSchema = z.strictObject({
  id: providerIdSchema,
  name: modelId.max(120),
  baseURL: z.string().trim().max(2048).refine(validEndpoint),
  api: z.enum(AI_ENDPOINT_APIS),
  modelIds: z
    .array(modelId)
    .min(1)
    .max(100)
    .transform((ids) => [...new Set(ids)]),
});
export const modelSelectionSchema = z.strictObject({
  providerId: providerIdSchema,
  modelId,
  thinkingLevel: z.enum(AI_THINKING_LEVELS).optional(),
});

export const isInternalEnv = (name: string) =>
  /^(EVIDENCE_|PI_CODING_AGENT_DIR$|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/i.test(
    name,
  );
const noNul = (value: string) => !value.includes('\0');
export const acpText = (max: number) =>
  z.string().trim().min(1).max(max).refine(noNul);
export const acpArgumentsSchema = z
  .array(z.string().max(16_384).refine(noNul))
  .max(100)
  .optional();
const envName = z.string().regex(/^[A-Za-z_][A-Za-z_0-9]*$/);
const envValue = z.string().max(16_384).refine(noNul);
export const registryEnvironmentSchema = z.record(envName, envValue).optional();
export const customEnvironmentSchema = z.record(
  envName.refine((name) => !isInternalEnv(name)),
  envValue,
);
export const externalProfileSchema = z.strictObject({
  name: acpText(120),
  command: acpText(4096),
  args: acpArgumentsSchema,
  supportsMcpPassthrough: z.boolean(),
});
export const customAcpProfileSchema = externalProfileSchema.extend({
  env: customEnvironmentSchema.optional(),
});
