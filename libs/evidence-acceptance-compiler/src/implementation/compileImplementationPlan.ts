import type {
  AcceptanceObligation,
  AcceptancePlan,
} from '../acceptancePlanSchema.js';
import { interactionPrerequisites } from './compileInteractions.js';
import { implementationBatches } from './implementationDependencies.js';
import type {
  ImplementationPlan,
  ImplementationTask,
} from './implementationPlan.js';
import {
  implementationOccurrenceKey,
  type ImplementationOccurrence,
} from './implementationIdentity.js';
import type { ImplementationContext } from './implementationSlices.js';
import {
  implementationTaskId,
  type InteractionSourceSummary,
} from './interactionContract.js';

type PlanGap = ImplementationPlan['data']['gaps'][number];

export function compileImplementationPlan(
  context: Pick<
    ImplementationContext,
    'planDigest' | 'slices' | 'excludedOperations'
  >,
  plan: AcceptancePlan,
  obligations: ReadonlyMap<string, readonly AcceptanceObligation[]>,
): ImplementationPlan {
  const flows = new Map(plan.data.flows.map((flow) => [flow.id, flow]));
  const stepIndexes = new Map(
    plan.data.flows.map(({ id, steps }) => [
      id,
      new Map(steps.map((step, index) => [step.occurrenceId, index])),
    ]),
  );
  const acceptanceSource: InteractionSourceSummary = {
    kind: 'acceptance',
    ref: plan.source.modelId,
    digest: context.planDigest,
  };
  const sources: InteractionSourceSummary[] = [
    {
      kind: 'model',
      ref: plan.source.modelId,
      digest: plan.source.modelDigest,
    },
    acceptanceSource,
  ];
  const interactions = context.slices.flatMap(
    ({ data: { sliceKey, interactions } }) =>
      interactions.map(({ interactionId, occurrences }) => ({
        interactionId,
        sliceKey,
        occurrences,
      })),
  );
  const planGaps: PlanGap[] = [];
  for (const { storyId, steps } of plan.data.storyReadiness) {
    for (const step of steps) {
      if (step.status === 'compiled') continue;
      const refs = [storyId, step.stepId];
      if (step.stepKey)
        refs.push(
          step.stepKey,
          implementationOccurrenceKey({
            flowId: storyId,
            occurrenceId: step.stepKey,
          }),
        );
      const ownGaps = step.ownGaps.length
        ? step.ownGaps
        : [
            {
              message: `Story step ${storyId}#${step.stepId} is ${step.status}.`,
            },
          ];
      for (const { message } of ownGaps)
        planGaps.push({ kind: 'uncompiled', message, refs });
    }
  }
  if (!context.slices.length && !planGaps.length)
    planGaps.push({
      kind: 'missing-source',
      message:
        'No business operation has executable HTTP acceptance obligations.',
      refs: [],
    });
  for (const { routeId, operationId, reason } of context.excludedOperations)
    planGaps.push({
      kind: 'unsupported',
      message: reason,
      refs: [routeId, operationId],
    });

  const tasksBySlice = new Map(
    context.slices.map(({ data }) => {
      const { sliceKey, operations, supportingReads } = data;
      const interactionRefs = data.interactions.map(
        ({ interactionId }) => interactionId,
      );
      const verificationOccurrences = [
        ...data.cases,
        ...data.derivedPrefixes,
      ].map(occurrenceOf);
      const operationRefs = operations.map(({ operationId }) => operationId);
      const taskSources: InteractionSourceSummary[] = [
        { kind: 'implementation', ref: sliceKey },
        ...operations.map(({ routeId, pointer }) => ({
          kind: 'implementation' as const,
          ref: routeId,
          pointer,
        })),
      ];
      const acceptanceRefs = verificationOccurrences.flatMap((occurrence) =>
        (obligations.get(implementationOccurrenceKey(occurrence)) ?? []).map(
          ({ obligationId }) => ({ kind: 'acceptance' as const, obligationId }),
        ),
      );
      const gaps: PlanGap[] = data.coverage.unexercisedRouteIds.map((ref) => ({
        kind: 'uncompiled',
        message: `No authored acceptance occurrence for ${ref}.`,
        refs: [sliceKey, ref],
      }));
      if (!acceptanceRefs.length && !gaps.length)
        gaps.push({
          kind: 'missing-source',
          message: `No executable HTTP acceptance obligations for ${data.summary}.`,
          refs: [sliceKey],
        });
      planGaps.push(...gaps);
      const resources = [
        ...new Set([
          ...data.entityRefs,
          ...supportingReads.map(({ routeId }) => routeId),
          ...data.cases.flatMap(({ seeds }) =>
            seeds.map(({ instanceId }) => instanceId),
          ),
        ]),
      ];
      const service = task(
        'service',
        operationRefs,
        data.cases.map(occurrenceOf),
        `Implement ${data.summary}`,
      );
      const verification = task(
        'verification',
        operationRefs,
        verificationOccurrences,
        `Verify ${data.summary}`,
      );
      verification.requires.push(service.taskId);
      const client = data.interactions.length
        ? task(
            'client',
            [
              ...new Set(
                data.interactions.flatMap(({ operationRefs }) => operationRefs),
              ),
            ],
            data.interactions.flatMap(({ occurrences }) => occurrences),
            `Implement client interactions for ${data.summary}`,
          )
        : undefined;
      return [sliceKey, { service, verification, client }] as const;

      function task(
        responsibility: ImplementationTask['responsibility'],
        operationRefs: string[],
        occurrences: ImplementationOccurrence[],
        objective: string,
      ): ImplementationTask {
        const identity = {
          responsibility,
          sliceKey,
          operationRefs,
          interactionRefs,
          occurrences,
        };
        return {
          ...identity,
          taskId: implementationTaskId(identity),
          objective,
          requires: [],
          scenarioPrerequisites: occurrences.flatMap((occurrence) => {
            const requires = dependenciesOf(occurrence);
            return requires.length ? [{ occurrence, requires }] : [];
          }),
          resources,
          completionCriteria:
            responsibility === 'verification'
              ? acceptanceRefs.map(({ obligationId }) => obligationId)
              : operationRefs,
          obligationRefs: responsibility === 'client' ? [] : acceptanceRefs,
          gaps,
          sources:
            responsibility === 'verification'
              ? [...taskSources, acceptanceSource]
              : taskSources,
        };
      }
    }),
  );
  const graph = new Map(
    context.slices.map(({ data }) => [data.sliceKey, data.dependsOn]),
  );
  const tasksByOccurrence = new Map<string, ImplementationTask>();
  for (const { client } of tasksBySlice.values()) {
    if (!client) continue;
    for (const occurrence of client.occurrences)
      tasksByOccurrence.set(implementationOccurrenceKey(occurrence), client);
  }
  for (const [sliceKey, { service, client }] of tasksBySlice) {
    const upstream = graph.get(sliceKey)!;
    for (const dependency of upstream)
      service.requires.push(tasksBySlice.get(dependency)!.service.taskId);
    if (client) {
      const dependencies = new Set<string>();
      for (const { requires } of client.scenarioPrerequisites)
        for (const prior of requires) {
          const dependency = tasksByOccurrence.get(
            implementationOccurrenceKey(prior),
          );
          if (dependency && upstream.includes(dependency.sliceKey))
            dependencies.add(dependency.taskId);
        }
      client.requires = [...dependencies];
    }
  }
  const tasksFor = (key: string): ImplementationTask[] => {
    const { service, client, verification } = tasksBySlice.get(key)!;
    return client ? [service, client, verification] : [service, verification];
  };
  const batches = implementationBatches(graph).map(({ id, sliceKeys }) => ({
    batchId: id,
    sliceKeys,
    taskIds: sliceKeys.flatMap((key) =>
      tasksFor(key).map(({ taskId }) => taskId),
    ),
  }));
  const sliceKeys = [...tasksBySlice.keys()];
  return {
    kind: 'ImplementationPlan',
    source: plan.source,
    data: {
      sliceKeys,
      interactions,
      tasks: sliceKeys.flatMap(tasksFor),
      batches,
      gaps: planGaps,
      sources,
    },
  };

  function dependenciesOf({
    flowId,
    occurrenceId,
  }: ImplementationOccurrence): ImplementationOccurrence[] {
    const flow = flows.get(flowId)!;
    const at = stepIndexes.get(flowId)!.get(occurrenceId)!;
    const step = flow.steps[at]!;
    const requires: ImplementationOccurrence[] = [];
    for (const dependency of interactionPrerequisites(step)) {
      for (const candidate of [flowId, ...flow.dependsOnFlows]) {
        const index = stepIndexes.get(candidate)?.get(dependency);
        if (index === undefined || (candidate === flowId && index >= at))
          continue;
        requires.push({ flowId: candidate, occurrenceId: dependency });
        break;
      }
    }
    return requires;
  }
}

function occurrenceOf({
  flowId,
  occurrenceId,
}: ImplementationOccurrence): ImplementationOccurrence {
  return { flowId, occurrenceId };
}
