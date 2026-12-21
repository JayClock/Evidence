import { z } from 'zod';
import {
  contractSourceSchema,
  generateContractSchema,
  readContract,
} from '@evidence/schema';
import {
  implementationOccurrenceSchema,
  implementationSliceKeySchema,
} from './implementationIdentity.js';
import {
  indexByIdentity,
  interactionId,
  interactionIdSchema,
  interactionJsonPointerSchema,
  interactionSourceSummarySchema,
  occurrenceKeys,
} from './interactionContract.js';
import { name } from './suiteProtocol.js';

const refs = z.array(name);

export const interactionInputSchema = z.strictObject({
  fieldRef: name,
  source: z.enum(['user', 'context', 'resource', 'service']),
  valueType: name,
  unit: name.optional(),
  precision: z.int().nonnegative().optional(),
  required: z.boolean(),
  requiredWhen: name.optional(),
  writable: z.boolean(),
  forbiddenReason: name.optional(),
  resourceRef: name.optional(),
});

export const interactionOutcomeSchema = z.strictObject({
  kind: z.enum(['accepted', 'rejected', 'pending', 'terminal']),
  factRef: name,
  source: z.enum(['service', 'resource', 'client']).optional(),
  detailRefs: refs.optional(),
  waitFor: name.optional(),
});

const failure = z.strictObject({
  failureRef: name,
  reason: name,
  recoveryRefs: refs,
  stop: z.boolean(),
});
export const interactionFailureSchema = z.discriminatedUnion('kind', [
  failure.extend({
    kind: z.literal('field'),
    pointer: interactionJsonPointerSchema,
  }),
  failure.extend({
    kind: z.enum(['operation', 'authorization', 'conflict', 'transport']),
  }),
]);

export const interactionObservationSchema = z.strictObject({
  observationRef: name,
  observer: name,
  trigger: z.enum([
    'entry',
    'before-action',
    'after-action',
    'after-wait',
    'failure',
  ]),
  requirement: z.enum([
    'visible',
    'available',
    'unavailable',
    'absent',
    'readable',
  ]),
  factRef: name,
  target: interactionJsonPointerSchema.optional(),
  expected: z.json().optional(),
  sources: z.array(interactionSourceSummarySchema).min(1),
});

export const interactionSchema = z.strictObject({
  interactionId: interactionIdSchema,
  action: name,
  roleRefs: refs.min(1),
  intent: name,
  prerequisites: refs,
  operationRefs: refs,
  occurrences: z.array(implementationOccurrenceSchema),
  inputs: z.array(interactionInputSchema),
  outcomes: z.array(interactionOutcomeSchema),
  failures: z.array(interactionFailureSchema),
  observations: z.array(interactionObservationSchema),
  sources: z.array(interactionSourceSummarySchema).min(1),
  branchRef: name.optional(),
});
export type Interaction = z.infer<typeof interactionSchema>;

export const interactionSpecSchema = z.strictObject({
  kind: z.literal('InteractionSpec'),
  source: contractSourceSchema,
  data: z.strictObject({
    sliceKey: implementationSliceKeySchema,
    summary: name,
    interactions: z.array(interactionSchema),
  }),
});
export type InteractionSpec = z.infer<typeof interactionSpecSchema>;

export function validateInteractionSpec(input: unknown): InteractionSpec {
  const spec = readContract(
    interactionSpecSchema,
    input,
    'INTERACTION_SPEC_SHAPE',
  );
  checkInteractions(spec.data);
  return spec;
}
export function checkInteractions({
  sliceKey,
  interactions,
}: Pick<InteractionSpec['data'], 'sliceKey' | 'interactions'>) {
  const byId = indexByIdentity(
    interactions,
    (interaction) => interaction.interactionId,
    'INTERACTION_SPEC_IDENTITY',
  );
  for (const [id, interaction] of byId) {
    const { action, roleRefs, branchRef } = interaction;
    if (id !== interactionId({ sliceKey, action, roleRefs, branchRef }))
      throw new Error(`INTERACTION_SPEC_IDENTITY: ${id}`);
    const roles = new Set(interaction.roleRefs);
    if (roles.size !== interaction.roleRefs.length)
      throw new Error(`INTERACTION_SPEC_REFERENCE: duplicate role in ${id}`);
    occurrenceKeys(interaction.occurrences, 'INTERACTION_SPEC_REFERENCE');
    indexByIdentity(
      interaction.inputs,
      ({ fieldRef }) => fieldRef,
      'INTERACTION_SPEC_INPUT',
    );
    indexByIdentity(
      interaction.failures,
      ({ failureRef }) => failureRef,
      'INTERACTION_SPEC_FAILURE',
    );
    indexByIdentity(
      interaction.observations,
      ({ observationRef }) => observationRef,
      'INTERACTION_SPEC_OBSERVATION',
    );
    for (const { observationRef, observer } of interaction.observations)
      if (!roles.has(observer))
        throw new Error(
          `INTERACTION_SPEC_REFERENCE: unknown observer for ${observationRef}`,
        );
  }
}

export const generateInteractionSpecSchema = () =>
  generateContractSchema('interaction-spec', interactionSpecSchema);
