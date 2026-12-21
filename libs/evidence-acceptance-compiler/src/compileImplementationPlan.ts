import { parseResponsePath } from '@evidence/fulfillment';
import {
  compareText,
  escapeJsonPointerSegment,
  type DomainModelDocument,
} from '@evidence/schema';
import type {
  AcceptanceObligation,
  AcceptancePlan,
} from './acceptancePlanSchema.js';
import {
  interactionOutcomes,
  interactionPrerequisites,
} from './compileInteractions.js';
import { implementationBatches } from './implementationDependencies.js';
import type {
  ImplementationPlan,
  ImplementationTask,
} from './implementationPlan.js';
import { implementationDetailOccurrences } from './implementationRelationships.js';
import {
  implementationOccurrenceKey,
  type ImplementationOccurrence,
} from './implementationIdentity.js';
import type { ImplementationContext } from './implementationSlices.js';
import type {
  ClientAcceptanceScene,
  ClientObligation,
  InteractionAcceptancePlan,
} from './interactionAcceptancePlan.js';
import {
  clientObligationId,
  implementationTaskId,
  type InteractionSourceSummary,
} from './interactionContract.js';

type ContextInput = Omit<
  ImplementationContext,
  'implementationPlan' | 'interactionAcceptancePlan'
>;
type PlanGap = ImplementationPlan['data']['gaps'][number];
type ClientGap = InteractionAcceptancePlan['data']['gaps'][number];

export function compileImplementationPlans(
  model: DomainModelDocument,
  context: ContextInput,
  plan: AcceptancePlan,
): {
  implementationPlan: ImplementationPlan;
  interactionAcceptancePlan: InteractionAcceptancePlan;
} {
  const flows = new Map(plan.data.flows.map((flow) => [flow.id, flow]));
  const stepIndexes = new Map(
    plan.data.flows.map(({ id, steps }) => [
      id,
      new Map(steps.map((step, index) => [step.occurrenceId, index])),
    ]),
  );
  const obligations = Map.groupBy(
    plan.data.obligations,
    implementationOccurrenceKey,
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
  const sceneGaps: ClientGap[] = [];
  const scopes = context.slices.map(({ data }) => {
    const cases = new Map(
      data.cases.map((item) => [implementationOccurrenceKey(item), item]),
    );
    const routes = new Map(
      data.operations.map((route) => [route.routeId, route]),
    );
    const gaps: PlanGap[] = data.coverage.unexercisedRouteIds.map((ref) => ({
      kind: 'uncompiled',
      message: `No authored acceptance occurrence for ${ref}.`,
      refs: [data.sliceKey, ref],
    }));
    const scenes: ClientAcceptanceScene[] = [];
    const clientObligations: ClientObligation[] = [];
    const clientGaps: ClientGap[] = [];
    for (const interaction of data.interactions) {
      for (const occurrence of interaction.occurrences) {
        const key = implementationOccurrenceKey(occurrence);
        const item = cases.get(key)!;
        const { step } = item;
        const route = routes.get(step.route.id)!;
        const flow = flows.get(occurrence.flowId)!;
        const stepIndex = stepIndexes
          .get(occurrence.flowId)!
          .get(occurrence.occurrenceId)!;
        const sceneSources = [
          ...interaction.sources,
          { ...acceptanceSource, ref: key },
        ];
        const sceneId = JSON.stringify([
          interaction.interactionId,
          occurrence.flowId,
          occurrence.occurrenceId,
        ]);
        const refs = [data.sliceKey, interaction.interactionId, key, sceneId];
        const rows: ClientObligation[] = [];
        const add = (
          observation: Omit<
            ClientObligation,
            'clientObligationId' | 'interactionId' | 'occurrence' | 'evidence'
          >,
        ) => {
          const identity = {
            interactionId: interaction.interactionId,
            occurrence,
            observer: observation.observer,
            observationRef: observation.observationRef,
          };
          rows.push({
            ...identity,
            ...observation,
            clientObligationId: clientObligationId(identity),
            evidence: 'real-client',
          });
        };
        if (route.method !== 'GET') {
          add({
            observer: step.actingRoleRef,
            observationRef: `request:${route.operationId}`,
            observationKind: 'request',
            timing: 'after-action',
            factRef: route.operationId,
            expected: {
              fields: step.inputs,
              forbidden: [
                ...new Set(
                  route.contract.forbiddenFields.map(({ name }) => name),
                ),
              ].sort(compareText),
            },
            sourceObligationRefs: (obligations.get(key) ?? [])
              .filter(({ assertion }) => assertion.kind === 'status')
              .map(({ obligationId }) => obligationId),
            sources: sceneSources,
          });
        }
        const fieldOrigins = new Map<string, AcceptanceObligation>();
        const sourcesOfField = [occurrence.occurrenceId];
        if (
          interaction.observations.some(
            ({ requirement }) => requirement === 'visible',
          )
        )
          sourcesOfField.push(
            ...implementationDetailOccurrences(flow.steps, stepIndex, route),
          );
        for (const occurrenceId of sourcesOfField) {
          for (const obligation of obligations.get(
            implementationOccurrenceKey({
              flowId: occurrence.flowId,
              occurrenceId,
            }),
          ) ?? []) {
            const { kind, target } = obligation.assertion;
            if (kind !== 'json-equal' || !target) continue;
            const pointer = parseResponsePath(target)
              .map((segment) => `/${escapeJsonPointerSegment(String(segment))}`)
              .join('');
            if (!fieldOrigins.has(pointer))
              fieldOrigins.set(pointer, obligation);
          }
        }
        const detailReads = new Set<string>();
        for (const observation of interaction.observations) {
          const {
            requirement,
            trigger,
            observer,
            observationRef,
            factRef,
            target,
          } = observation;
          const matched =
            target === undefined ? undefined : fieldOrigins.get(target);
          const kind =
            requirement === 'available' || requirement === 'unavailable'
              ? 'availability'
              : requirement === 'absent'
                ? 'absence'
                : 'value';
          const expected = matched
            ? matched.assertion.expected
            : observation.expected;
          if (requirement === 'visible' && expected === undefined)
            clientGaps.push({
              kind: 'missing-observation',
              message: `No formal value for ${factRef} in this occurrence.`,
              refs: [...refs, observationRef],
            });
          if (matched && matched.occurrenceId !== occurrence.occurrenceId)
            detailReads.add(factRef);
          add({
            observer,
            observationRef,
            factRef,
            observationKind: kind,
            timing: trigger,
            ...(target !== undefined && { target }),
            ...(expected !== undefined && { expected }),
            sourceObligationRefs: matched ? [matched.obligationId] : [],
            sources: matched
              ? [
                  ...observation.sources,
                  { ...acceptanceSource, ref: matched.obligationId },
                ]
              : observation.sources,
          });
        }
        if (!rows.length) {
          clientGaps.push({
            kind: 'missing-observation',
            message: `No authored client observation for ${interaction.action}.`,
            refs,
          });
          continue;
        }
        clientObligations.push(...rows);
        const fieldSources = new Map(
          interaction.inputs
            .filter(({ writable }) => writable)
            .map(({ fieldRef, source }) => [fieldRef, source]),
        );
        const inputs = Object.entries(step.inputs).map(([fieldRef, value]) => {
          const source = fieldSources.get(fieldRef);
          return {
            fieldRef,
            value,
            source:
              source === 'resource' || source === 'context'
                ? source
                : ('user' as const),
          };
        });
        const observe = (timings: ClientObligation['timing'][]) =>
          rows
            .filter(({ timing }) => timings.includes(timing))
            .map(({ clientObligationId: id }) => ({
              kind: 'observe' as const,
              clientObligationRef: id,
            }));
        const outcomes = interactionOutcomes(step, route);
        const waitFor = outcomes.find(
          ({ waitFor }) => waitFor !== undefined,
        )?.waitFor;
        scenes.push({
          sceneId,
          interactionId: interaction.interactionId,
          occurrence,
          roleRefs: interaction.roleRefs,
          prerequisites: interactionPrerequisites(step),
          inputs,
          actions: [
            ...observe(['entry', 'before-action']),
            ...inputs.map(({ fieldRef }) => ({
              kind: 'provide' as const,
              fieldRef,
            })),
            { kind: 'invoke', actionRef: interaction.action },
            ...[...detailReads].map((factRef) => ({
              kind: 'read' as const,
              factRef,
            })),
            ...observe(['after-action', 'failure']),
            ...(waitFor !== undefined && step.asyncPoll
              ? [{ kind: 'wait' as const, conditionRef: waitFor }]
              : []),
            ...observe(['after-wait']),
          ],
          clientObligationRefs: rows.map(({ clientObligationId: id }) => id),
          terminationConditions: waitFor ? [waitFor] : [outcomes[0]!.factRef],
          sources: sceneSources,
        });
      }
    }
    sceneGaps.push(...clientGaps);
    return { data, gaps, scenes, clientObligations, clientGaps };
  });

  const declaredStories = new Map(
    model.stories.map((story) => [story.id, story]),
  );
  const uncompiled: PlanGap[] = [];
  for (const { storyId, steps } of plan.data.storyReadiness) {
    for (const step of steps) {
      if (step.status === 'compiled') continue;
      const observations =
        declaredStories.get(storyId)?.steps.find(({ id }) => id === step.stepId)
          ?.observations ?? [];
      const refs = [storyId, step.stepId, ...observations.map(({ id }) => id)];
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
        uncompiled.push({ kind: 'uncompiled', message, refs });
    }
  }
  const scenes = scopes.flatMap((scope) => scope.scenes);
  const clientObligations = scopes.flatMap((scope) => scope.clientObligations);
  sceneGaps.push(
    ...uncompiled.map(({ message, refs }) => ({
      kind: 'uncompiled' as const,
      message,
      refs,
    })),
  );
  if (!scenes.length && !sceneGaps.length)
    sceneGaps.push({
      kind: 'missing-scene',
      message: 'No executable authored client scene was compiled.',
      refs: [],
    });

  const tasksBySlice = new Map(
    scopes.map(({ data, clientObligations, gaps, clientGaps }) => {
      const { sliceKey, operations, supportingReads } = data;
      const interactionRefs = data.interactions.map(
        ({ interactionId }) => interactionId,
      );
      const clientOccurrences = data.interactions.flatMap(
        ({ occurrences }) => occurrences,
      );
      const verificationOccurrences = [
        ...data.cases,
        ...data.derivedPrefixes,
      ].map(occurrenceOf);
      const operationRefs = [
        ...new Set(operations.map(({ operationId }) => operationId)),
      ];
      const clientOperations = [
        ...new Set(
          data.interactions.flatMap(({ operationRefs }) => operationRefs),
        ),
      ];
      const taskSources: InteractionSourceSummary[] = [
        { kind: 'implementation', ref: sliceKey },
        ...operations.map(({ routeId, pointer }) => ({
          kind: 'implementation' as const,
          ref: routeId,
          pointer,
        })),
      ];
      const clientRefs = clientObligations.map(({ clientObligationId }) => ({
        kind: 'client' as const,
        clientObligationId,
      }));
      const acceptanceRefs = verificationOccurrences.flatMap((occurrence) =>
        (obligations.get(implementationOccurrenceKey(occurrence)) ?? []).map(
          ({ obligationId }) => ({ kind: 'acceptance' as const, obligationId }),
        ),
      );
      const resources = [
        ...new Set([
          ...data.entityRefs,
          ...supportingReads.map(({ routeId }) => routeId),
          ...data.cases.flatMap(({ seeds }) =>
            seeds.map(({ instanceId }) => instanceId),
          ),
        ]),
      ];
      const observationGaps = clientGaps.map(({ kind, message, refs }) => ({
        kind:
          kind === 'missing-observation'
            ? ('missing-source' as const)
            : ('missing-interaction' as const),
        message,
        refs,
      }));
      const service = task(
        'service',
        operationRefs,
        data.cases.map(occurrenceOf),
        `Implement ${data.summary}`,
        operationRefs,
        acceptanceRefs,
        taskSources,
      );
      const verification = task(
        'verification',
        operationRefs,
        verificationOccurrences,
        `Verify ${data.summary}`,
        [
          ...acceptanceRefs.map(({ obligationId }) => obligationId),
          ...clientRefs.map(({ clientObligationId }) => clientObligationId),
        ],
        [...acceptanceRefs, ...clientRefs],
        [...taskSources, acceptanceSource],
      );
      const client = data.interactions.length
        ? task(
            'client',
            clientOperations,
            clientOccurrences,
            `Implement client interactions for ${data.summary}`,
            clientRefs.map(({ clientObligationId }) => clientObligationId),
            clientRefs,
            taskSources,
          )
        : undefined;
      return [sliceKey, { service, verification, client }] as const;

      function task(
        responsibility: ImplementationTask['responsibility'],
        operationRefs: string[],
        occurrences: ImplementationOccurrence[],
        objective: string,
        completionCriteria: string[],
        obligationRefs: ImplementationTask['obligationRefs'],
        sources: InteractionSourceSummary[],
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
          completionCriteria,
          obligationRefs,
          gaps:
            responsibility === 'service' ? gaps : [...gaps, ...observationGaps],
          sources,
        };
      }
    }),
  );
  const graph = new Map(
    context.slices.map(({ data }) => [data.sliceKey, data.dependsOn]),
  );
  const tasksByOccurrence = new Map<string, ImplementationTask>();
  for (const { client } of tasksBySlice.values())
    for (const occurrence of client?.occurrences ?? [])
      tasksByOccurrence.set(implementationOccurrenceKey(occurrence), client!);
  for (const [sliceKey, { service, client, verification }] of tasksBySlice) {
    for (const dependency of graph.get(sliceKey)!)
      service.requires.push(tasksBySlice.get(dependency)!.service.taskId);
    verification.requires.push(service.taskId);
    if (client) {
      verification.requires.push(client.taskId);
      const dependencies = new Set(client.requires);
      for (const { requires } of client.scenarioPrerequisites)
        for (const prior of requires) {
          const dependency = tasksByOccurrence.get(
            implementationOccurrenceKey(prior),
          );
          if (dependency && graph.get(sliceKey)!.includes(dependency.sliceKey))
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
  const sliceKeys = context.slices.map(({ data }) => data.sliceKey);
  const excluded = context.excludedOperations.map(
    ({ routeId, operationId, reason }) => ({
      kind: 'unsupported' as const,
      message: reason,
      refs: [routeId, operationId],
    }),
  );
  return {
    implementationPlan: {
      kind: 'ImplementationPlan',
      source: plan.source,
      data: {
        sliceKeys,
        interactions,
        tasks: sliceKeys.flatMap(tasksFor),
        batches,
        gaps: [
          ...uncompiled,
          ...excluded,
          ...scopes.flatMap(({ gaps }) => gaps),
        ],
        sources,
      },
    },
    interactionAcceptancePlan: {
      kind: 'InteractionAcceptancePlan',
      source: plan.source,
      data: {
        interactions,
        scenes,
        clientObligations,
        gaps: sceneGaps,
        sources,
        obligationIds: plan.data.obligations.map(
          ({ obligationId }) => obligationId,
        ),
      },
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
