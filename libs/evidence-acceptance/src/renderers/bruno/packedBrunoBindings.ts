import { deliveryAssetPathSchema } from '../../deliveryAssetPath.js';
import { z } from 'zod';
import { generateContractSchema } from '@evidence/acceptance-compiler';
import { implementationSliceKeySchema } from '@evidence/acceptance-compiler/implementation';
import {
  brunoBindingEnvelope,
  brunoBindingMetadataSchema,
  brunoOccurrenceBindingSchema,
} from './brunoToolBindingSchema.js';

const index = z.int().nonnegative();
const names = z.array(z.string().min(1));
export const packedBrunoRefSchema = z.tuple([
  index.describe('Index into flows'),
  index.describe('Index into the selected flow’s steps'),
]);
export const packedBrunoFlowsSchema = z.array(
  z.strictObject({
    flowId: brunoOccurrenceBindingSchema.shape.flowId,
    tier: brunoOccurrenceBindingSchema.shape.tier,
    entry: z.discriminatedUnion('status', [
      z.strictObject({
        status: z.literal('native-only'),
        reason: z.string().min(1),
      }),
      z.strictObject({
        status: z.literal('available'),
        folder: deliveryAssetPathSchema,
        requestFiles: z
          .array(z.string().regex(/^\d{3,}-[a-z0-9_-]+\.bru$/))
          .nonempty()
          .describe('Ordered request filenames in the flow folder'),
        configFiles: z.array(deliveryAssetPathSchema).nonempty(),
      }),
    ]),
    steps: z
      .array(
        brunoOccurrenceBindingSchema
          .omit({
            flowId: true,
            tier: true,
            entry: true,
            obligationIds: true,
            unsupportedObligationIds: true,
          })
          .extend({
            obligations: names,
            unsupported: names,
            requestCount: z.int().positive().optional(),
          }),
      )
      .nonempty(),
  }),
);
const brunoSliceBindingSchema = z.strictObject({
  cases: z.array(
    z.strictObject({
      binding: packedBrunoRefSchema,
      detailReads: z.array(packedBrunoRefSchema),
    }),
  ),
  negatives: z.array(packedBrunoRefSchema),
  prefixes: z.array(packedBrunoRefSchema),
  prefixCommands: z
    .record(z.string().min(1), z.string().min(1))
    .describe('Commands keyed by the JSON-encoded [flowId, occurrenceId] pair'),
});
export type BrunoSliceBinding = z.infer<typeof brunoSliceBindingSchema>;

export const brunoToolBindingSchema = z.strictObject({
  ...brunoBindingEnvelope,
  data: brunoBindingMetadataSchema.extend({
    flows: packedBrunoFlowsSchema,
    bySlice: z.record(implementationSliceKeySchema, brunoSliceBindingSchema),
  }),
});
export type BrunoToolBinding = z.infer<typeof brunoToolBindingSchema>;
export const generateBrunoToolBindingSchema = () =>
  generateContractSchema('bruno-tool-binding', brunoToolBindingSchema);

type PackedBrunoFlows = z.infer<typeof packedBrunoFlowsSchema>;
export type PackedBrunoFlow = PackedBrunoFlows[number];
export type PackedBrunoRef = z.infer<typeof packedBrunoRefSchema>;

export function packedBrunoStep(
  flows: PackedBrunoFlows,
  [flowIndex, stepIndex]: PackedBrunoRef,
) {
  const flow = flows[flowIndex];
  const step = flow?.steps[stepIndex];
  if (!flow || !step)
    throw new Error(`PUBLISHED_SLICE_BINDING_REF: ${flowIndex}/${stepIndex}`);
  return { flow, step };
}
