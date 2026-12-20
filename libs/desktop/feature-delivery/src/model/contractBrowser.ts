import type {
  DeliveryReviewRoute,
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
  LiveDeliveryPreview,
  RouteNegativeCase,
} from '@evidence/desktop-contracts/delivery';
import { canonicalStepRef, groupDefinedBy } from '@evidence/schema';
import type { StoryStepLocation } from '@evidence/model-core';

export type ContractBrowseMode = 'stories' | 'routes' | 'negative';

export interface DeliveryOpenTarget {
  storyId?: string;
  stepRef?: string;
  sequence?: number;
  routeId?: string | null;
  caseId?: string;
  requestId?: number;
  concept?: { entityId: string; attribute?: string; revision?: number };
}

export interface ContractBrowseView {
  context?: string | undefined;
  storyId?: string | undefined;
  query?: string | undefined;
  selection?: DeliveryOpenTarget | undefined;
  requested?: boolean | undefined;
  focus?: boolean | undefined;
  evidenceTab?: string | undefined;
  exampleLabel?: string | undefined;
  prerequisitesCase?: string | undefined;
}

export interface ContractCall {
  flow: DeliveryStoryFlow;
  step: DeliveryStoryStepBinding;
  location: StoryStepLocation;
}

export interface ContractRow {
  target: DeliveryOpenTarget;
  route?: DeliveryReviewRoute | undefined;
  call?: ContractCall | undefined;
  negative?: RouteNegativeCase | undefined;
  root?: true;
}

export function contractCalls(analysis: LiveDeliveryPreview): ContractCall[] {
  const snapshot = {
    modelId: analysis.preview.modelId,
    modelDigest: analysis.modelDigest,
  };
  return analysis.storyFlows.flatMap((flow) =>
    flow.steps.map((step) => ({
      flow,
      step,
      location: {
        snapshot,
        flowId: flow.storyId,
        stepKey: step.ref,
        storyId: step.storyId,
        authorStepRef: canonicalStepRef(step.storyId, step.stepId),
        ...(flow.journey && { journeyId: flow.storyId }),
        sourceKind: step.origin,
      },
    })),
  );
}

export function caseSource(item: RouteNegativeCase) {
  return item.origin === 'derived' ? item.derivation : item.counterexample;
}

/** Match within the current expanded table, preserving missing and duplicate rows. */
export function resolveContractTarget(
  rows: readonly ContractRow[],
  target: DeliveryOpenTarget,
) {
  const { sequence, ...identity } = target;
  let found: ContractRow | undefined;
  for (const row of rows) {
    if (!matchesContractTarget(row, identity)) continue;
    if (found) return { status: 'ambiguous' as const };
    found = row;
  }
  return found && (sequence === undefined || sequence === found.target.sequence)
    ? { status: 'found' as const, row: found }
    : { status: 'missing' as const };
}

const callTarget = ({ location, step }: ContractCall): DeliveryOpenTarget => ({
  storyId: location.flowId,
  stepRef: location.stepKey,
  sequence: step.sequence,
  routeId: step.routeId,
});

export function contractExample(
  route: DeliveryReviewRoute,
  activeStepId: string | null,
  authoredStepRef?: string,
) {
  const exact = route.examples.filter(
    (example) => example.label === activeStepId,
  );
  if (exact.length) return exact.length === 1 ? exact[0] : undefined;
  const authored =
    authoredStepRef === undefined
      ? []
      : route.examples.filter(
          (example) =>
            canonicalStepRef(example.storyId, example.stepId) ===
            authoredStepRef,
        );
  return authored.length === 1 ? authored[0] : undefined;
}

export function contractRows(
  analysis: LiveDeliveryPreview,
  mode: ContractBrowseMode,
  calls: readonly ContractCall[],
): ContractRow[] {
  const byRoute = new Map(
    analysis.reviewRoutes.map((route) => [route.id, route]),
  );
  const routes = new Map(
    analysis.candidateRoutes.map((route) => [route.id, route]),
  );
  if (mode === 'stories')
    return [
      ...calls.map((call) => ({
        target: callTarget(call),
        route:
          byRoute.get(call.step.routeId ?? '') ??
          routes.get(call.step.routeId ?? ''),
        call,
      })),
      ...(analysis.readBindings ?? []).flatMap((binding) => {
        const { storyId, stepId } = binding;
        if (canonicalStepRef(storyId, stepId) !== binding.ref) return [];
        const route =
          byRoute.get(binding.routeId) ?? routes.get(binding.routeId);
        return route
          ? [
              {
                target: {
                  storyId,
                  stepRef: binding.ref,
                  routeId: binding.routeId,
                },
                route,
              },
            ]
          : [];
      }),
    ];
  if (mode === 'negative')
    return Object.entries(analysis.preview.negativeDefenses).flatMap(
      ([routeId, cases]) =>
        (cases ?? []).map((negative) => {
          const source = caseSource(negative);
          const matches = calls.filter(
            ({ location, step }) =>
              location.flowId === source?.sourceFlowId &&
              location.stepKey === source?.sourceStepRef &&
              step.routeId === (negative.sourceOccurrence?.routeId ?? routeId),
          );
          const call = matches.length === 1 ? matches[0] : undefined;
          return {
            target: {
              ...(call && callTarget(call)),
              routeId,
              caseId: negative.id,
            },
            route: byRoute.get(routeId) ?? routes.get(routeId),
            call,
            negative,
          };
        }),
    );
  const rows: ContractRow[] = [...byRoute.values()].map((route) => ({
    target: { routeId: route.id },
    route,
  }));
  if (
    analysis.openapi.paths['/']?.get &&
    !rows.some(({ route }) => route?.path === '/' && route.method === 'GET')
  )
    rows.push({ target: { routeId: 'getApiRoot' }, root: true });
  return rows;
}

export function matchesContractTarget(
  row: ContractRow,
  target: DeliveryOpenTarget,
) {
  const rowTarget = row.target;
  return (
    (target.routeId === undefined || target.routeId === rowTarget.routeId) &&
    (target.storyId === undefined || target.storyId === rowTarget.storyId) &&
    (target.stepRef === undefined || target.stepRef === rowTarget.stepRef) &&
    (target.sequence === undefined || target.sequence === rowTarget.sequence) &&
    (target.caseId === undefined || target.caseId === rowTarget.caseId)
  );
}

function matchesQuery(
  row: ContractRow,
  calls: readonly ContractCall[],
  query: string,
  candidate?: LiveDeliveryPreview['candidateRoutes'][number],
) {
  const { route, call, negative, root } = row;
  const callFields = ({ step, flow }: ContractCall) => [
    flow.title,
    flow.storyId,
    step.ref,
    step.activity,
    step.actorRef,
    step.actorLabel,
    step.workObjectRef,
    step.workObjectLabel,
    step.prerequisiteAlias,
  ];
  const values = [
    root ? 'GET / 发现服务与可用操作' : '',
    ...calls.flatMap(callFields),
    ...(call ? callFields(call) : []),
    ...(route
      ? [
          route.method,
          route.path,
          route.summary,
          route.entityLabel,
          route.entityRef,
          ...route.allowedPartyRoleRefs,
          ...(candidate?.allowedRoleLabels ?? []),
          ...[
            route.fields,
            route.outputFields,
            route.derived,
            route.serviceIds,
            route.serviceValues,
            route.stamped,
          ].flatMap((fields) =>
            fields.flatMap(({ name, label, meaning }) => [
              name,
              label,
              meaning,
            ]),
          ),
        ]
      : []),
    negative?.title,
    negative?.actingRoleLabel,
    negative?.responseBody?.code,
    negative?.status.toString(),
    negative && caseSource(negative)?.sourceStepRef,
    negative?.origin === 'rule_counterexample'
      ? negative.counterexample.ruleRef
      : undefined,
  ]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase();
  return query.split(/\s+/).every((token) => values.includes(token));
}

export function visibleContractRows(
  analysis: LiveDeliveryPreview,
  rows: readonly ContractRow[],
  view: ContractBrowseView,
  calls: readonly ContractCall[],
) {
  const query = view.query?.trim().toLocaleLowerCase();
  const callsByRoute = groupDefinedBy(
    calls,
    ({ step }) => step.routeId ?? undefined,
  );
  const candidatesByRoute = new Map(
    analysis.candidateRoutes.map((route) => [route.id, route]),
  );
  return rows.filter((row) => {
    const routeCalls =
      row.call || row.negative || !row.route
        ? []
        : (callsByRoute.get(row.route.id) ?? []);
    if (
      view.context &&
      view.context !==
        (row.route?.contextRef ?? row.call?.flow.primaryContextRef)
    )
      return false;
    const sourceStory =
      row.call?.flow.storyId ??
      (row.negative && caseSource(row.negative)?.sourceFlowId) ??
      row.target.storyId;
    if (
      view.storyId &&
      (row.call || row.negative
        ? view.storyId !== sourceStory
        : !row.route?.activatedByStories?.includes(view.storyId) &&
          !routeCalls.some(({ flow }) => flow.storyId === view.storyId))
    )
      return false;
    return (
      !query ||
      matchesQuery(
        row,
        routeCalls,
        query,
        candidatesByRoute.get(row.target.routeId ?? ''),
      )
    );
  });
}
