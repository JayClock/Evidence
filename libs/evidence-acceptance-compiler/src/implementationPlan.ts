import { z } from 'zod';
import {
  contractSourceSchema,
  generateContractSchema,
  readContract,
} from '@evidence/schema';
import {
  implementationOccurrenceKey,
  implementationOccurrenceSchema,
  implementationSliceKeySchema,
} from './implementationSliceSchema.js';
import {
  clientObligationIdSchema,
  implementationResponsibilities,
  implementationTaskId,
  implementationTaskIdSchema,
  indexByIdentity,
  indexInteractionRefs,
  interactionIdSchema,
  interactionRefSchema,
  interactionSourceSummarySchema,
  occurrenceKeys,
} from './interactionContract.js';
import { name } from './suiteProtocol.js';

const refs = z.array(name);
export const implementationScenarioPrerequisiteSchema = z.strictObject({
  occurrence: implementationOccurrenceSchema,
  requires: z.array(implementationOccurrenceSchema).min(1),
});

export const implementationGapSchema = z.strictObject({
  kind: z.enum([
    'missing-interaction',
    'missing-source',
    'unsupported',
    'uncompiled',
  ]),
  message: name,
  refs,
});

export const implementationObligationRefSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('acceptance'), obligationId: name }),
  z.strictObject({
    kind: z.literal('client'),
    clientObligationId: clientObligationIdSchema,
  }),
]);

export const implementationTaskSchema = z.strictObject({
  taskId: implementationTaskIdSchema,
  responsibility: z.enum(implementationResponsibilities),
  sliceKey: implementationSliceKeySchema,
  objective: name,
  operationRefs: refs,
  interactionRefs: z.array(interactionIdSchema),
  occurrences: z.array(implementationOccurrenceSchema),
  requires: z.array(implementationTaskIdSchema),
  scenarioPrerequisites: z.array(implementationScenarioPrerequisiteSchema),
  resources: refs,
  completionCriteria: refs,
  obligationRefs: z.array(implementationObligationRefSchema),
  gaps: z.array(implementationGapSchema),
  sources: z.array(interactionSourceSummarySchema),
});
export type ImplementationTask = z.infer<typeof implementationTaskSchema>;

export const implementationPlanBatchSchema = z.strictObject({
  batchId: name,
  sliceKeys: z.array(implementationSliceKeySchema).min(1),
  taskIds: z.array(implementationTaskIdSchema).min(1),
});
export type ImplementationPlanBatch = z.infer<
  typeof implementationPlanBatchSchema
>;

export const implementationPlanSchema = z.strictObject({
  kind: z.literal('ImplementationPlan'),
  source: contractSourceSchema,
  data: z.strictObject({
    sliceKeys: z.array(implementationSliceKeySchema),
    interactions: z.array(interactionRefSchema),
    tasks: z.array(implementationTaskSchema),
    batches: z.array(implementationPlanBatchSchema),
    gaps: z.array(implementationGapSchema),
    sources: z.array(interactionSourceSummarySchema),
  }),
});
export type ImplementationPlan = z.infer<typeof implementationPlanSchema>;

export function validateImplementationPlan(input: unknown): ImplementationPlan {
  const plan = readContract(
    implementationPlanSchema,
    input,
    'IMPLEMENTATION_PLAN_SHAPE',
  );
  const { data } = plan;
  const referenceCode = 'IMPLEMENTATION_PLAN_REFERENCE';
  const batchCode = 'IMPLEMENTATION_PLAN_BATCH';
  const slices = new Set(data.sliceKeys);
  if (slices.size !== data.sliceKeys.length)
    throw new Error(`${referenceCode}: duplicate slice`);
  const interactions = indexInteractionRefs(data.interactions, referenceCode);
  for (const { sliceKey } of interactions.values())
    if (!slices.has(sliceKey))
      throw new Error(`${referenceCode}: unknown slice ${sliceKey}`);
  const tasks = indexByIdentity(
    data.tasks,
    ({ taskId }) => taskId,
    'IMPLEMENTATION_PLAN_IDENTITY',
  );
  for (const task of tasks.values()) {
    const { taskId } = task;
    if (taskId !== implementationTaskId(task))
      throw new Error(`IMPLEMENTATION_PLAN_IDENTITY: ${taskId}`);
    if (!slices.has(task.sliceKey))
      throw new Error(`${referenceCode}: unknown slice ${task.sliceKey}`);
    if (
      new Set(task.interactionRefs).size !== task.interactionRefs.length ||
      new Set(task.operationRefs).size !== task.operationRefs.length ||
      new Set(task.requires).size !== task.requires.length
    )
      throw new Error(`${referenceCode}: duplicate reference in ${taskId}`);
    for (const interactionId of task.interactionRefs)
      if (interactions.get(interactionId)?.sliceKey !== task.sliceKey)
        throw new Error(
          `${referenceCode}: unknown interaction ${interactionId} in ${task.sliceKey}`,
        );
    const occurrences = occurrenceKeys(task.occurrences, referenceCode);
    const prerequisites = new Set<string>();
    for (const { occurrence, requires } of task.scenarioPrerequisites) {
      const key = implementationOccurrenceKey(occurrence);
      if (!occurrences.has(key) || prerequisites.has(key))
        throw new Error(
          `${referenceCode}: invalid prerequisite occurrence ${key} in ${taskId}`,
        );
      prerequisites.add(key);
      if (occurrenceKeys(requires, referenceCode).has(key))
        throw new Error(`${referenceCode}: occurrence ${key} requires itself`);
    }
    for (const dependency of task.requires)
      if (dependency === taskId || !tasks.has(dependency))
        throw new Error(
          `IMPLEMENTATION_PLAN_DEPENDENCY: ${taskId} requires ${dependency}`,
        );
  }
  const batches = new Set<string>();
  const batchByTask = new Map<string, number>();
  for (const [
    index,
    { batchId, sliceKeys, taskIds },
  ] of data.batches.entries()) {
    if (batches.has(batchId))
      throw new Error(`${batchCode}: duplicate ${batchId}`);
    batches.add(batchId);
    const batchSlices = new Set(sliceKeys);
    if (batchSlices.size !== sliceKeys.length)
      throw new Error(`${batchCode}: duplicate slice in ${batchId}`);
    const taskSlices = new Set<string>();
    for (const taskId of taskIds) {
      const task = tasks.get(taskId);
      if (!task || batchByTask.has(taskId))
        throw new Error(`${batchCode}: unknown or repeated task ${taskId}`);
      if (!batchSlices.has(task.sliceKey))
        throw new Error(`${batchCode}: task ${taskId} is outside ${batchId}`);
      batchByTask.set(taskId, index);
      taskSlices.add(task.sliceKey);
    }
    if (taskSlices.size !== batchSlices.size)
      throw new Error(`${batchCode}: unmatched slice in ${batchId}`);
  }
  for (const { taskId, requires } of tasks.values()) {
    const batch = batchByTask.get(taskId);
    if (batch === undefined)
      throw new Error(`${batchCode}: no batch for ${taskId}`);
    for (const dependency of requires)
      if (batchByTask.get(dependency)! > batch)
        throw new Error(
          `${batchCode}: ${dependency} is in a later batch than ${taskId}`,
        );
  }
  return plan;
}

export const generateImplementationPlanSchema = () =>
  generateContractSchema('implementation-plan', implementationPlanSchema);
