import type { ImplementationQuery } from '@evidence/schema';
import type { AcceptanceObligation } from './acceptancePlanSchema.js';
import {
  interactionOutcomes,
  interactionPrerequisites,
} from './compileInteractions.js';
import { reverseImplementationClosure } from './implementationDependencies.js';
import type {
  ImplementationPlan,
  ImplementationTask,
} from './implementationPlan.js';
import {
  readImplementationContext,
  type ImplementationContext,
} from './implementationSlices.js';
import {
  implementationOccurrenceKey,
  type ImplementationOccurrence,
} from './implementationIdentity.js';
import {
  implementationPrefixObligations,
  type ImplementationCase,
  type ImplementationDerivedPrefix,
  type ImplementationOperation,
  type ImplementationSlice,
} from './implementationSliceSchema.js';
import type {
  ClientAcceptanceScene,
  ClientObligation,
  InteractionAcceptancePlan,
} from './interactionAcceptancePlan.js';
import type { Interaction } from './interactionSpec.js';

type Readiness = ImplementationContext['storyReadiness'][number];
type SnapshotIdentity = Pick<ImplementationContext, 'planDigest'> & {
  kind: 'ImplementationContextView';
  snapshot: ImplementationContext['source'];
  storyReadiness: Readiness[];
};

type CardData = ImplementationSlice['data'];
type Audience = NonNullable<ImplementationQuery['audience']>;
type ViewGap =
  | (ImplementationPlan['data']['gaps'][number] & { source: 'implementation' })
  | (InteractionAcceptancePlan['data']['gaps'][number] & {
      source: 'client-acceptance';
    });
type DerivedPrefix = ImplementationDerivedPrefix & {
  obligations: AcceptanceObligation[];
};

type ViewIdentity = Pick<
  CardData,
  'sliceKey' | 'identity' | 'summary' | 'coverage' | 'dependsOn'
> &
  SnapshotIdentity & {
    status: 'available';
    source: ImplementationSlice['source'];
    verificationDigest: string;
    dependents: string[];
    selection: Partial<ImplementationOccurrence> & {
      operationId?: string;
      obligationId?: string;
      obligationIds?: string[];
    };
    tasks: ImplementationTask[];
    interactions: Interaction[];
    clientObligations: ClientObligation[];
    gaps: ViewGap[];
  };

type OperationEvidence = Pick<
  CardData,
  | 'operations'
  | 'supportingReads'
  | 'navigation'
  | 'requestLifecycles'
  | 'asyncSeams'
>;
type ViewData = {
  frontend: Omit<OperationEvidence, 'operations'> & {
    scenes: ClientAcceptanceScene[];
  };
  backend: OperationEvidence &
    Pick<CardData, 'cases' | 'rules'> & {
      obligations: AcceptanceObligation[];
    };
  testing: Pick<CardData, 'cases' | 'skippedDerivations'> & {
    derivedPrefixes: DerivedPrefix[];
    obligations: AcceptanceObligation[];
    scenes: ClientAcceptanceScene[];
  };
};

export type ImplementationContextView =
  | (SnapshotIdentity & {
      status: 'uncompiled';
      audience: Audience;
      selection: ImplementationOccurrence;
      step: Readiness['steps'][number];
      omitted: [];
      full?: ImplementationQuery;
    })
  | (ViewIdentity &
      (
        | { audience: 'full'; card: ImplementationSlice; omitted: [] }
        | {
            [Role in keyof ViewData]: {
              audience: Role;
              data: ViewData[Role];
              full: ImplementationQuery;
              omitted: string[];
            };
          }[keyof ViewData]
      ));

const responsibility = {
  frontend: 'client',
  backend: 'service',
  testing: 'verification',
} as const;

function projectInteraction(
  interaction: Interaction,
  { flowId, occurrenceId, step }: ImplementationCase,
  route: ImplementationOperation,
  relatedFailures: ReadonlySet<string>,
  scenes: readonly ClientAcceptanceScene[],
  clientObligations: readonly ClientObligation[],
): Interaction {
  const scene = scenes.find(
    ({ interactionId }) => interactionId === interaction.interactionId,
  );
  return {
    ...interaction,
    occurrences: [{ flowId, occurrenceId }],
    operationRefs: interaction.operationRefs.filter(
      (ref) => ref === route.operationId || ref === route.routeId,
    ),
    prerequisites: scene?.prerequisites ?? interactionPrerequisites(step),
    outcomes: interactionOutcomes(step, route),
    failures: interaction.failures.filter(({ failureRef }) =>
      relatedFailures.has(failureRef),
    ),
    observations: interaction.observations.map((observation) => {
      const obligation = clientObligations.find(
        ({ interactionId, observationRef, observer }) =>
          interactionId === interaction.interactionId &&
          observationRef === observation.observationRef &&
          observer === observation.observer,
      );
      if (!obligation) return observation;
      const { expected: _, ...definition } = observation;
      return obligation.expected === undefined
        ? definition
        : { ...definition, expected: obligation.expected };
    }),
  };
}

/** A gap with specific references follows those references even when it also names a shared parent. */
function gapFilter(
  scopes: readonly {
    known: ReadonlySet<string>;
    selected: ReadonlySet<string>;
  }[],
) {
  return (refs: readonly string[], fallback: boolean) => {
    for (const { known, selected } of scopes) {
      if (refs.some((ref) => known.has(ref)))
        return refs.some((ref) => selected.has(ref));
    }
    return fallback;
  };
}

function operationEvidence(
  data: CardData,
  operations: ImplementationOperation[],
  routeId: string | undefined,
): OperationEvidence {
  if (!routeId) {
    const { supportingReads, navigation, requestLifecycles, asyncSeams } = data;
    return {
      operations,
      supportingReads,
      navigation,
      requestLifecycles,
      asyncSeams,
    };
  }
  const supportingReads = data.supportingReads.filter((read) =>
    operations.some(
      (operation) => operation.canonicalReadRouteId === read.routeId,
    ),
  );
  const routeIds = new Set([
    routeId,
    ...supportingReads.map((read) => read.routeId),
  ]);
  const operationIds = new Set(
    [...operations, ...supportingReads].map((item) => item.operationId),
  );
  const navigation = data.navigation.filter(
    (link) =>
      routeIds.has(link.sourceRouteId) || routeIds.has(link.targetRouteId),
  );
  const requestLifecycles = data.requestLifecycles.flatMap((lifecycle) => {
    const transitions = lifecycle.transitions.filter((transition) =>
      transition.operationIds.some((operationId) =>
        operationIds.has(operationId),
      ),
    );
    return transitions.length ||
      operations.some(({ entityRef }) => entityRef === lifecycle.requestRef)
      ? [{ ...lifecycle, transitions }]
      : [];
  });
  const asyncSeams = data.asyncSeams.filter(
    ({ requestRouteId, confirmRouteIds, breachRouteIds }) =>
      (typeof requestRouteId === 'string' && routeIds.has(requestRouteId)) ||
      [confirmRouteIds, breachRouteIds].some(
        (refs) =>
          Array.isArray(refs) &&
          refs.some((ref) => typeof ref === 'string' && routeIds.has(ref)),
      ),
  );
  return {
    operations,
    supportingReads,
    navigation,
    requestLifecycles,
    asyncSeams,
  };
}

function ruleEvidence(
  data: CardData,
  evidence: OperationEvidence,
  cases: ImplementationCase[],
) {
  const refs = new Set<string>();
  for (const { contract } of [
    ...evidence.operations,
    ...evidence.supportingReads,
  ]) {
    for (const ruleRefs of Object.values(contract.ruleRefs)) {
      for (const ref of ruleRefs) refs.add(ref);
    }
    for (const { ruleRef } of contract.outputFields) {
      if (typeof ruleRef === 'string') refs.add(ruleRef);
    }
  }
  for (const { transitions } of evidence.requestLifecycles) {
    for (const { ruleRef } of transitions) refs.add(ruleRef);
  }
  for (const { calculations, counterexample } of cases) {
    for (const { ruleRef } of calculations) refs.add(ruleRef);
    if (counterexample) refs.add(counterexample.ruleRef);
  }
  return data.rules.filter(({ id }) => refs.has(id));
}

/** Select implementation and acceptance evidence using the captured model and exact call identities. */
export function implementationView(
  context: ImplementationContext,
  { target, audience = 'full' }: ImplementationQuery,
  verificationDigestOf: (card: ImplementationSlice) => string,
): ImplementationContextView {
  const snapshot = {
    kind: 'ImplementationContextView' as const,
    snapshot: context.source,
    planDigest: context.planDigest,
  };
  const full: ImplementationQuery = { target, audience: 'full' };
  if ('flowId' in target) {
    const readiness = context.storyReadiness.find(
      ({ storyId }) => storyId === target.flowId,
    );
    const step = readiness?.steps.find(
      ({ stepKey, status }) =>
        stepKey === target.occurrenceId && status !== 'compiled',
    );
    if (readiness && step)
      return {
        ...snapshot,
        status: 'uncompiled',
        audience,
        selection: target,
        step,
        storyReadiness: [readiness],
        omitted: [],
        ...(audience !== 'full' && { full }),
      };
  }

  const {
    slice: card,
    occurrence,
    prefixOccurrence,
    operation,
  } = readImplementationContext(context, target);
  const { data } = card;
  const { sliceKey, identity, summary, dependsOn, coverage } = data;
  const selected = occurrence ?? prefixOccurrence;
  const routeId =
    operation?.routeId ??
    occurrence?.step.route.id ??
    prefixOccurrence?.routeId;
  const wholeCard = routeId === undefined;
  const operations = wholeCard
    ? data.operations
    : data.operations.filter((item) => item.routeId === routeId);
  const operationId =
    operation?.operationId ??
    occurrence?.step.route.operationId ??
    prefixOccurrence?.obligations[0]?.operationId;
  const matchesOperation = (ref: string) =>
    ref === operationId || ref === routeId;
  const cases = selected
    ? occurrence
      ? [occurrence]
      : []
    : data.cases.filter(({ step }) => wholeCard || step.route.id === routeId);
  const derivedPrefixes: DerivedPrefix[] = selected
    ? prefixOccurrence
      ? [prefixOccurrence]
      : []
    : data.derivedPrefixes
        .filter((item) => wholeCard || item.routeId === routeId)
        .map((item) => ({
          ...item,
          obligations: implementationPrefixObligations(data, item),
        }));
  const occurrenceRefs = new Set(
    [...cases, ...derivedPrefixes].map(implementationOccurrenceKey),
  );
  const matchesOccurrence = (item: ImplementationOccurrence) =>
    occurrenceRefs.has(implementationOccurrenceKey(item));
  const stories = new Set(
    cases.flatMap(({ flowId, step }) => [flowId, step.provenance.storyId]),
  );
  for (const item of derivedPrefixes) stories.add(item.flowId);
  const storyReadiness = context.storyReadiness.filter(({ storyId }) =>
    stories.has(storyId),
  );
  const obligations = [...cases, ...derivedPrefixes].flatMap(
    (item) => item.obligations,
  );
  const obligationIds = new Set(
    obligations.map(({ obligationId }) => obligationId),
  );
  const interactions = wholeCard
    ? data.interactions
    : data.interactions.flatMap((item) => {
        if (selected)
          return item.occurrences.some(matchesOccurrence) ? [item] : [];
        const operationRefs = item.operationRefs.filter(matchesOperation);
        if (!operationRefs.length) return [];
        const occurrences = item.occurrences.filter(matchesOccurrence);
        if (!occurrences.length && item.occurrences.length) return [];
        return [{ ...item, operationRefs, occurrences }];
      });
  const relatedFailures = new Set(occurrenceRefs);
  if (occurrence) {
    for (const item of data.cases) {
      if (item.negativeOf && matchesOccurrence(item.negativeOf))
        relatedFailures.add(implementationOccurrenceKey(item));
    }
  }
  const interactionIds = new Set(
    interactions.map(({ interactionId }) => interactionId),
  );
  const acceptance = context.interactionAcceptancePlan.data;
  const scenes = acceptance.scenes.filter(
    (scene) =>
      interactionIds.has(scene.interactionId) &&
      matchesOccurrence(scene.occurrence),
  );
  const clientObligations = acceptance.clientObligations.filter(
    (obligation) =>
      interactionIds.has(obligation.interactionId) &&
      matchesOccurrence(obligation.occurrence),
  );
  const clientObligationIds = new Set(
    clientObligations.map(({ clientObligationId }) => clientObligationId),
  );
  const plan = context.implementationPlan.data;
  const cardTasks = plan.tasks.filter((task) => task.sliceKey === sliceKey);
  const scopedTasks = cardTasks.filter((task) => {
    if (wholeCard || task.occurrences.some(matchesOccurrence)) return true;
    const includesOperation = task.operationRefs.some(matchesOperation);
    if (prefixOccurrence && task.responsibility === 'service')
      return includesOperation;
    if (selected && task.occurrences.length) return false;
    return (
      includesOperation ||
      task.interactionRefs.some((ref) => interactionIds.has(ref))
    );
  });

  const knownOccurrenceRefs = new Set([
    ...data.cases.map(implementationOccurrenceKey),
    ...data.derivedPrefixes.map(implementationOccurrenceKey),
  ]);
  const selectedGapOccurrences = new Set(occurrenceRefs);
  for (const { storyId, steps } of storyReadiness) {
    for (const { stepKey } of steps) {
      if (stepKey === undefined) continue;
      const ref = implementationOccurrenceKey({
        flowId: storyId,
        occurrenceId: stepKey,
      });
      knownOccurrenceRefs.add(ref);
      if (wholeCard) selectedGapOccurrences.add(ref);
    }
  }
  const cardInteractionIds = new Set(
    data.interactions.map(({ interactionId }) => interactionId),
  );
  const matchesGap = gapFilter([
    {
      known: new Set([
        ...knownOccurrenceRefs,
        ...acceptance.obligationIds,
        ...acceptance.clientObligations
          .filter(({ interactionId }) => cardInteractionIds.has(interactionId))
          .map(({ clientObligationId }) => clientObligationId),
        ...acceptance.scenes
          .filter(({ interactionId }) => cardInteractionIds.has(interactionId))
          .map(({ sceneId }) => sceneId),
      ]),
      selected: new Set([
        ...selectedGapOccurrences,
        ...obligationIds,
        ...clientObligationIds,
        ...scenes.map(({ sceneId }) => sceneId),
      ]),
    },
    {
      known: new Set([
        ...cardInteractionIds,
        ...data.operations.flatMap((item) => [item.routeId, item.operationId]),
        ...cardTasks.map(({ taskId }) => taskId),
      ]),
      selected: new Set([
        ...interactionIds,
        ...operations.flatMap((item) => [item.routeId, item.operationId]),
        ...scopedTasks.map(({ taskId }) => taskId),
      ]),
    },
    {
      known: new Set([
        ...data.cases.flatMap(({ flowId, step }) => [
          flowId,
          step.provenance.storyId,
        ]),
        sliceKey,
      ]),
      selected: new Set([...stories, sliceKey]),
    },
  ]);
  const tasks = scopedTasks.filter(
    (task) =>
      audience === 'full' || task.responsibility === responsibility[audience],
  );
  // Keep the task ID as the reference to its complete assignment in the plan.
  const projectedTasks = wholeCard
    ? tasks
    : tasks.map((task) => ({
        ...task,
        operationRefs: task.operationRefs.filter(matchesOperation),
        interactionRefs: task.interactionRefs.filter((ref) =>
          interactionIds.has(ref),
        ),
        occurrences: task.occurrences.filter(matchesOccurrence),
        scenarioPrerequisites: task.scenarioPrerequisites.filter(
          ({ occurrence }) => matchesOccurrence(occurrence),
        ),
        completionCriteria: task.completionCriteria.filter((ref) =>
          matchesGap([ref], true),
        ),
        obligationRefs: task.obligationRefs.filter((ref) =>
          ref.kind === 'acceptance'
            ? obligationIds.has(ref.obligationId)
            : clientObligationIds.has(ref.clientObligationId),
        ),
        gaps: task.gaps.filter(({ refs }) => matchesGap(refs, true)),
        sources: task.sources.filter(({ ref }) => matchesGap([ref], true)),
      }));
  const gaps = new Map<string, ViewGap>();
  function addGap(gap: ViewGap) {
    gaps.set(
      JSON.stringify([gap.source, gap.kind, gap.message, gap.refs]),
      gap,
    );
  }
  for (const gap of plan.gaps) {
    if (matchesGap(gap.refs, gap.refs.length === 0))
      addGap({ ...gap, source: 'implementation' });
  }
  for (const { gaps: taskGaps } of scopedTasks) {
    for (const gap of taskGaps) {
      if (matchesGap(gap.refs, true))
        addGap({ ...gap, source: 'implementation' });
    }
  }
  for (const gap of acceptance.gaps) {
    if (matchesGap(gap.refs, gap.refs.length === 0))
      addGap({ ...gap, source: 'client-acceptance' });
  }

  const affected = reverseImplementationClosure(
    context.slices.map(({ data }) => data),
    [sliceKey],
  );
  affected.delete(sliceKey);
  const common: ViewIdentity = {
    ...snapshot,
    status: 'available',
    source: card.source,
    verificationDigest: verificationDigestOf(card),
    storyReadiness,
    sliceKey,
    identity,
    summary,
    coverage,
    dependsOn,
    dependents: [...affected].sort(),
    selection: {
      ...(operationId !== undefined && { operationId }),
      ...(selected && {
        flowId: selected.flowId,
        occurrenceId: selected.occurrenceId,
        obligationIds: selected.obligations.map(
          ({ obligationId }) => obligationId,
        ),
      }),
      ...('obligationId' in target && { obligationId: target.obligationId }),
    },
    tasks: projectedTasks,
    interactions: occurrence
      ? interactions.map((item) =>
          projectInteraction(
            item,
            occurrence,
            operations[0]!,
            relatedFailures,
            scenes,
            clientObligations,
          ),
        )
      : interactions,
    clientObligations,
    gaps: [...gaps.values()],
  };
  if (audience === 'full') return { ...common, audience, card, omitted: [] };

  const omitted = ['card'];
  switch (audience) {
    case 'frontend': {
      const { supportingReads, navigation, requestLifecycles, asyncSeams } =
        operationEvidence(data, operations, routeId);
      return {
        ...common,
        audience,
        full,
        omitted,
        data: {
          supportingReads,
          navigation,
          requestLifecycles,
          asyncSeams,
          scenes,
        },
      };
    }
    case 'backend': {
      const evidence = operationEvidence(data, operations, routeId);
      const rules = wholeCard
        ? data.rules
        : ruleEvidence(data, evidence, cases);
      return {
        ...common,
        audience,
        full,
        omitted,
        data: { ...evidence, cases, rules, obligations },
      };
    }
    case 'testing':
      return {
        ...common,
        audience,
        full,
        omitted,
        data: {
          cases,
          derivedPrefixes,
          obligations,
          scenes,
          skippedDerivations: wholeCard
            ? data.skippedDerivations
            : data.skippedDerivations.filter(
                ({ sourceFlowId, sourceStepRef }) =>
                  matchesOccurrence({
                    flowId: sourceFlowId,
                    occurrenceId: sourceStepRef,
                  }),
              ),
        },
      };
  }
}
