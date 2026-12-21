import { z } from 'zod';
import {
  contractSourceSchema,
  generateContractSchema,
  readContract,
} from '@evidence/schema';
import {
  implementationOccurrenceKey,
  implementationOccurrenceSchema,
} from './implementationSliceSchema.js';
import {
  clientObligationId,
  clientObligationIdSchema,
  indexByIdentity,
  indexInteractionRefs,
  interactionIdSchema,
  interactionJsonPointerSchema,
  interactionRefSchema,
  interactionSourceSummarySchema,
} from './interactionContract.js';
import { name } from './suiteProtocol.js';

const refs = z.array(name);

export const clientBusinessInputSchema = z.strictObject({
  fieldRef: name,
  value: z.json(),
  source: z.enum(['user', 'context', 'resource']),
});

export const clientActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('provide'), fieldRef: name }),
  z.strictObject({ kind: z.literal('invoke'), actionRef: name }),
  z.strictObject({ kind: z.literal('read'), factRef: name }),
  z.strictObject({ kind: z.literal('wait'), conditionRef: name }),
  z.strictObject({
    kind: z.literal('observe'),
    clientObligationRef: clientObligationIdSchema,
  }),
]);

export const clientObligationSchema = z.strictObject({
  clientObligationId: clientObligationIdSchema,
  interactionId: interactionIdSchema,
  occurrence: implementationOccurrenceSchema,
  observer: name,
  observationRef: name,
  observationKind: z.enum([
    'visibility',
    'availability',
    'absence',
    'value',
    'request',
  ]),
  timing: z.enum([
    'entry',
    'before-action',
    'after-action',
    'after-wait',
    'failure',
  ]),
  factRef: name,
  target: interactionJsonPointerSchema.optional(),
  expected: z.json().optional(),
  sourceObligationRefs: refs,
  evidence: z.enum(['real-client', 'simulated']),
  sources: z.array(interactionSourceSummarySchema).min(1),
});
export type ClientObligation = z.infer<typeof clientObligationSchema>;

export const clientAcceptanceSceneSchema = z.strictObject({
  sceneId: name,
  interactionId: interactionIdSchema,
  occurrence: implementationOccurrenceSchema,
  roleRefs: refs.min(1),
  prerequisites: refs,
  inputs: z.array(clientBusinessInputSchema),
  actions: z.array(clientActionSchema).min(1),
  clientObligationRefs: z.array(clientObligationIdSchema),
  terminationConditions: refs,
  sources: z.array(interactionSourceSummarySchema),
});
export type ClientAcceptanceScene = z.infer<typeof clientAcceptanceSceneSchema>;

export const interactionAcceptanceGapSchema = z.strictObject({
  kind: z.enum([
    'missing-scene',
    'missing-observation',
    'unsupported-platform',
    'uncompiled',
  ]),
  message: name,
  refs,
});

export const interactionAcceptancePlanSchema = z.strictObject({
  kind: z.literal('InteractionAcceptancePlan'),
  source: contractSourceSchema,
  data: z.strictObject({
    interactions: z.array(interactionRefSchema),
    obligationIds: refs,
    scenes: z.array(clientAcceptanceSceneSchema),
    clientObligations: z.array(clientObligationSchema),
    gaps: z.array(interactionAcceptanceGapSchema),
    sources: z.array(interactionSourceSummarySchema),
  }),
});
export type InteractionAcceptancePlan = z.infer<
  typeof interactionAcceptancePlanSchema
>;

export function validateInteractionAcceptancePlan(
  input: unknown,
): InteractionAcceptancePlan {
  const plan = readContract(
    interactionAcceptancePlanSchema,
    input,
    'INTERACTION_ACCEPTANCE_PLAN_SHAPE',
  );
  const { data } = plan;
  const referenceCode = 'INTERACTION_ACCEPTANCE_PLAN_REFERENCE';
  const identityCode = 'INTERACTION_ACCEPTANCE_PLAN_IDENTITY';
  const interactions = indexInteractionRefs(data.interactions, referenceCode);
  const sourceObligations = new Set(data.obligationIds);
  if (sourceObligations.size !== data.obligationIds.length)
    throw new Error(`${referenceCode}: duplicate source obligation`);
  const obligations = indexByIdentity(
    data.clientObligations,
    (obligation) => obligation.clientObligationId,
    identityCode,
  );
  for (const [id, obligation] of obligations) {
    if (id !== clientObligationId(obligation))
      throw new Error(`${identityCode}: ${id}`);
    requireOccurrence(obligation);
    const { sourceObligationRefs } = obligation;
    if (new Set(sourceObligationRefs).size !== sourceObligationRefs.length)
      throw new Error(`${referenceCode}: duplicate source obligation in ${id}`);
    for (const sourceRef of obligation.sourceObligationRefs)
      if (!sourceObligations.has(sourceRef))
        throw new Error(
          `${referenceCode}: unknown source obligation ${sourceRef}`,
        );
  }
  if (!data.scenes.length && !data.gaps.length)
    throw new Error(
      'INTERACTION_ACCEPTANCE_PLAN_EMPTY: empty plan requires a reason',
    );
  const scenes = indexByIdentity(
    data.scenes,
    ({ sceneId }) => sceneId,
    identityCode,
  );
  const assigned = new Set<string>();
  for (const [sceneId, scene] of scenes) {
    requireOccurrence(scene);
    const roles = new Set(scene.roleRefs);
    if (roles.size !== scene.roleRefs.length)
      throw new Error(`${referenceCode}: duplicate role in ${sceneId}`);
    const obligationRefs = new Set(scene.clientObligationRefs);
    if (obligationRefs.size !== scene.clientObligationRefs.length)
      throw new Error(`${referenceCode}: duplicate obligation in ${sceneId}`);
    for (const ref of obligationRefs) {
      if (assigned.has(ref))
        throw new Error(`${referenceCode}: repeated assignment ${ref}`);
      assigned.add(ref);
      const obligation = obligations.get(ref);
      if (
        !obligation ||
        obligation.interactionId !== scene.interactionId ||
        obligation.occurrence.flowId !== scene.occurrence.flowId ||
        obligation.occurrence.occurrenceId !== scene.occurrence.occurrenceId ||
        !roles.has(obligation.observer)
      )
        throw new Error(
          `${referenceCode}: unknown client obligation ${ref} in ${sceneId}`,
        );
    }
    const fields = indexByIdentity(
      scene.inputs,
      ({ fieldRef }) => fieldRef,
      referenceCode,
    );
    const observed = new Set<string>();
    for (const action of scene.actions) {
      if (action.kind === 'provide' && !fields.has(action.fieldRef))
        throw new Error(
          `${referenceCode}: unknown field ${action.fieldRef} in ${sceneId}`,
        );
      if (
        action.kind === 'observe' &&
        (!obligationRefs.has(action.clientObligationRef) ||
          observed.has(action.clientObligationRef))
      )
        throw new Error(
          `${referenceCode}: unknown observation ${action.clientObligationRef} in ${sceneId}`,
        );
      if (action.kind === 'observe') observed.add(action.clientObligationRef);
    }
    if (observed.size !== obligationRefs.size || observed.size === 0)
      throw new Error(`${referenceCode}: missing observation in ${sceneId}`);
  }
  if (assigned.size !== obligations.size)
    throw new Error(`${referenceCode}: unassigned client obligation`);
  return plan;

  function requireOccurrence({
    interactionId,
    occurrence,
  }: Pick<ClientAcceptanceScene, 'interactionId' | 'occurrence'>): void {
    const key = implementationOccurrenceKey(occurrence);
    if (!interactions.get(interactionId)?.occurrences.has(key))
      throw new Error(
        `${referenceCode}: unknown occurrence ${key} in ${interactionId}`,
      );
  }
}

export const generateInteractionAcceptancePlanSchema = () =>
  generateContractSchema(
    'interaction-acceptance-plan',
    interactionAcceptancePlanSchema,
  );
