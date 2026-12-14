import { z } from 'zod';
import {
  AttributeASTSchema,
  AttributeNameSchema,
  CapabilityOperationSchema,
  DomainIdSchema,
  EntityIdSchema,
  RuleASTSyntaxSchema,
  StoryStepIdSchema,
  canonicalStepRef,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  computeSubgraphDependencyClosure,
  indexStoryReview,
  isBlockingAssumption,
} from '@evidence/model-core';
import type { ModelSession } from './createModelSession.js';

export const HardeningJobSchema = z.strictObject({
  storyId: DomainIdSchema,
  stepId: StoryStepIdSchema,
  baseRevision: z.string().regex(/^sha256:[a-f0-9]{64}$/u),
});
export type HardeningJob = z.infer<typeof HardeningJobSchema>;

export const EngineeringPatchSchema = z.strictObject({
  rules: z
    .array(
      z.strictObject({
        id: DomainIdSchema,
        patch: RuleASTSyntaxSchema.pick({
          expression: true,
          bindings: true,
          counterexamples: true,
        }).partial(),
      }),
    )
    .optional(),
  fields: z
    .array(
      z.strictObject({
        entityId: EntityIdSchema,
        name: AttributeNameSchema,
        patch: AttributeASTSchema.pick({
          source: true,
          derivedByRuleRef: true,
          valueType: true,
          required: true,
        }).partial(),
      }),
    )
    .optional(),
  gateways: z
    .array(
      z.strictObject({
        roleId: EntityIdSchema,
        operation: AttributeNameSchema,
        patch: CapabilityOperationSchema.pick({
          errors: true,
          idempotency: true,
        }).partial(),
      }),
    )
    .optional(),
});
export const hardeningCompletionTool = {
  name: 'harden_subgraph_to_l2',
  description: 'Return a scoped engineering patch for the current revision.',
  parameters: z.toJSONSchema(EngineeringPatchSchema),
};

export type EngineeringPatch = z.infer<typeof EngineeringPatchSchema>;
export const HardenSubgraphInputSchema = HardeningJobSchema.extend({
  engineering: EngineeringPatchSchema,
});
export type HardenSubgraphInput = z.infer<typeof HardenSubgraphInputSchema>;

export function hardeningScope(
  document: DomainModelDocument,
  job: HardeningJob,
) {
  const index = indexStoryReview(document);
  const scope = computeSubgraphDependencyClosure(
    index,
    job.storyId,
    job.stepId,
  );
  const story = index.stories.get(job.storyId);
  if (
    !scope ||
    scope.revision !== job.baseRevision ||
    !scope.assumptions.length ||
    scope.assumptions.some(isBlockingAssumption) ||
    !story ||
    story.deliveryRevisions?.[job.stepId] === scope.revision
  )
    throw new Error('该步骤的业务口径或校验版本已变化。');
  return { ...scope, story };
}

/** Shared by the sandbox candidate and the compare-and-swap applied to the live model. */
export function applySubgraphHardening(
  draft: DomainModelDocument,
  input: HardenSubgraphInput,
) {
  const scope = hardeningScope(draft, input);
  const reject = () => {
    throw new Error('局部硬化修改超出已批准的工程范围。');
  };
  for (const { id, patch } of input.engineering.rules ?? []) {
    const rule = draft.rules.find((item) => item.id === id);
    if (!rule || !scope.ruleIds.has(id)) {
      reject();
      continue;
    }
    if (
      Object.values(patch.bindings ?? {}).some(
        (binding) => 'ref' in binding && !scope.entityIds.has(binding.ref),
      )
    )
      reject();
    if (
      patch.counterexamples?.some(
        (example) =>
          !scope.stepRefs.has(
            canonicalStepRef(example.storyId, example.atStepId),
          ),
      )
    )
      reject();
    Object.assign(rule, patch);
  }
  for (const { entityId, name, patch } of input.engineering.fields ?? []) {
    const field = draft.entities
      .find(({ id }) => id === entityId)
      ?.attributes?.find((item) => item.name === name);
    if (!field || !scope.entityIds.has(entityId)) {
      reject();
      continue;
    }
    if (
      field.timeRole ||
      (patch.derivedByRuleRef && !scope.ruleIds.has(patch.derivedByRuleRef)) ||
      (patch.source?.kind === 'reference' &&
        !scope.entityIds.has(patch.source.entityRef)) ||
      (patch.source?.kind === 'capability-output' &&
        !scope.entityIds.has(patch.source.roleRef))
    )
      reject();
    Object.assign(field, patch);
  }
  for (const { roleId, operation, patch } of input.engineering.gateways ?? []) {
    const role = draft.entities.find(({ id }) => id === roleId);
    const capability =
      role?.category === 'role' && role.kind === 'third_party'
        ? role.capabilities?.find(({ name }) => name === operation)
        : undefined;
    if (!capability || !scope.entityIds.has(roleId)) {
      reject();
      continue;
    }
    Object.assign(capability, patch);
  }
  const checked = computeSubgraphDependencyClosure(
    indexStoryReview(draft),
    input.storyId,
    input.stepId,
  )!;
  (scope.story.deliveryRevisions ??= {})[input.stepId] = checked.revision;
  return { createdIds: [] };
}

export function pendingHardeningJobs(
  document: DomainModelDocument,
): HardeningJob[] {
  if (!document.assumptions?.length) return [];
  const index = indexStoryReview(document);
  return document.stories.flatMap((story) => {
    for (const step of story.steps.toSorted(
      (a, b) => a.sequence - b.sequence,
    )) {
      const scope = computeSubgraphDependencyClosure(index, story.id, step.id);
      if (!scope?.assumptions.length) continue;
      if (scope.assumptions.some(isBlockingAssumption)) return [];
      if (story.deliveryRevisions?.[step.id] !== scope.revision)
        return [
          { storyId: story.id, stepId: step.id, baseRevision: scope.revision },
        ];
    }
    return [];
  });
}

export type HardeningRunResult =
  | { ok: true; engineering: EngineeringPatch }
  | { ok: false; reason: string; gaps?: readonly string[] };

export interface HardeningFailure {
  job: HardeningJob;
  reason: string;
  gaps?: readonly string[];
}

export type HardeningRunner = (
  document: DomainModelDocument,
  job: HardeningJob,
) => Promise<HardeningRunResult>;

/** Run one worker per editor. Scope revisions allow unrelated edits during the request. */
export function createBackgroundHardeningQueue(
  session: ModelSession,
  run: HardeningRunner,
  onActive: (job?: HardeningJob) => void,
  onFailure?: (failure: HardeningFailure) => void,
) {
  const attempts = new Map<string, string>();
  let active = false;
  let disposed = false;
  const schedule = () => {
    if (active || disposed || session.isDocumentLocked()) return;
    const snapshot = session.getDocument();
    const jobs = pendingHardeningJobs(snapshot);
    const keys = new Set(jobs.map(({ storyId }) => storyId));
    for (const key of attempts.keys()) if (!keys.has(key)) attempts.delete(key);
    const job = jobs.find(
      ({ storyId, baseRevision }) => attempts.get(storyId) !== baseRevision,
    );
    if (!job) return;
    active = true;
    attempts.set(job.storyId, job.baseRevision);
    onActive(job);
    const fail = (reason: string, gaps?: readonly string[]) => {
      if (
        !disposed &&
        pendingHardeningJobs(session.getDocument()).some(
          ({ storyId, stepId, baseRevision }) =>
            storyId === job.storyId &&
            stepId === job.stepId &&
            baseRevision === job.baseRevision,
        )
      )
        onFailure?.({ job, reason, gaps });
    };
    void Promise.resolve()
      .then(async () => {
        if (disposed) return;
        const result = await run(snapshot, job);
        if (disposed) return;
        if (!result.ok) return fail(result.reason, result.gaps);
        if (session.isDocumentLocked()) {
          attempts.delete(job.storyId);
          return;
        }
        // The typed operator rechecks its entire local footprint synchronously.
        session.dispatch({
          operator: 'harden_subgraph_to_l2',
          input: { ...job, engineering: result.engineering },
        });
      })
      .catch((error: unknown) => {
        fail(error instanceof Error ? error.message : String(error));
      })
      .finally(() => {
        active = false;
        if (disposed) return;
        onActive();
        schedule();
      });
  };
  const unsubscribe = session.subscribe((event) => {
    if (
      event.type === 'document-changed' ||
      (event.type === 'document-lock-changed' && !event.locked)
    )
      schedule();
  });
  schedule();
  return {
    retry() {
      attempts.clear();
      schedule();
    },
    dispose() {
      disposed = true;
      unsubscribe();
    },
  };
}
