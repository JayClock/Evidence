import { deliveryAssetPathSchema } from '../../deliveryAssetPath.js';
import { z } from 'zod';
import {
  acceptancePlanSchema,
  acceptanceTiers,
  contractDigestSchema,
} from '@evidence/acceptance-compiler';
import { implementationOccurrenceSchema } from '@evidence/acceptance-compiler/implementation';

export const brunoEnvironment = 'test';
export const brunoToolBindingFile = 'bruno-tool-binding.json';
export const brunoCommonFiles = [
  'bruno.json',
  'collection.bru',
  `environments/${brunoEnvironment}.bru`,
] as const;

const name = z.string().min(1);
const gateSchema = z.strictObject({
  flowCount: z.int().nonnegative(),
  requestCount: z.int().nonnegative(),
  command: name.nullable(),
});
export const brunoOccurrenceBindingSchema = z.strictObject({
  ...implementationOccurrenceSchema.shape,
  routeId: name,
  operationId: name,
  method: z.enum(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']),
  path: name,
  tier: z.enum(acceptanceTiers),
  negativeOf: implementationOccurrenceSchema.optional(),
  obligationIds: z.array(name),
  unsupportedObligationIds: z.array(name),
  entry: z.discriminatedUnion('status', [
    z.strictObject({ status: z.literal('native-only'), reason: name }),
    z.strictObject({
      status: z.literal('available'),
      folder: deliveryAssetPathSchema,
      file: deliveryAssetPathSchema,
      prefixFiles: z.array(deliveryAssetPathSchema).nonempty(),
      configFiles: z.array(deliveryAssetPathSchema).nonempty(),
      command: name,
    }),
  ]),
});
export const brunoBindingMetadataSchema = z.strictObject({
  planDigest: contractDigestSchema,
  cwd: z.literal('.evidence/acceptance'),
  cwdBase: z.literal('project-root'),
  requestFileBase: z.literal('collection-root'),
  environment: z.literal(brunoEnvironment),
  environmentFile: z.literal(`environments/${brunoEnvironment}.bru`),
  environmentPlaceholders: z.array(name),
  isolation: name,
  limitations: z.array(name),
  gates: z.strictObject({
    smoke: gateSchema,
    happy: gateSchema,
    ruleCounterexamples: gateSchema,
    full: gateSchema,
  }),
});

export const brunoBindingEnvelope = {
  kind: z.literal('BrunoToolBinding'),
  source: acceptancePlanSchema.shape.source,
};
export type BrunoOccurrenceBinding = z.infer<
  typeof brunoOccurrenceBindingSchema
>;
