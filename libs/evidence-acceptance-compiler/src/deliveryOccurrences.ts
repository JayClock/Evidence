import type {
  DeliveryCandidateRoute,
  DeliveryReviewRoute,
  DeliveryStoryFlow,
  DeliveryStoryStepBinding,
} from '@evidence/api/delivery';
import {
  indexStoryFlowSteps,
  indexStorySteps,
  readStoryRoute,
  storyStepLocation,
  storyLocationKey,
  uniqueMatch,
  type StoryStepLocation,
} from '@evidence/model-core';
import {
  canonicalStepRef,
  equalJsonData,
  groupDefinedBy,
} from '@evidence/schema';
import type { AcceptanceOccurrence } from './acceptancePlanSchema.js';
import type { RouteNegativeCase } from './negativeDefenses.js';
import { sameAuthor } from './negativePlanBindings.js';
import type { StoryReadinessReport } from './storyReadiness.js';
import type { AcceptanceStep } from './types.js';

export interface DeliveryAcceptanceFlow {
  readonly id: string;
  readonly steps: readonly (Pick<
    AcceptanceStep,
    | 'ref'
    | 'status'
    | 'navigation'
    | 'inputs'
    | 'assertions'
    | 'captures'
    | 'provenance'
  > & {
    readonly occurrence?: AcceptanceOccurrence;
    readonly method: AcceptanceStep['route']['method'];
    readonly parameters?: AcceptanceStep['parameters'];
    readonly path: string;
  })[];
}

export interface DeliveryOccurrenceTarget {
  routeId: string;
  storyId?: string | undefined;
  stepRef?: string | undefined;
  caseId?: string | undefined;
}

export interface DomainAcceptanceStep {
  ref: string;
  sequence: number;
  routeId: string;
}

interface DeliveryOccurrenceInput {
  modelDigest: string;
  preview: {
    modelId: string;
    negativeDefenses: Readonly<
      Partial<Record<string, readonly RouteNegativeCase[]>>
    >;
  };
  candidateRoutes: readonly DeliveryCandidateRoute[];
  reviewRoutes: readonly DeliveryReviewRoute[];
  storyFlows: readonly DeliveryStoryFlow[];
  readBindings?: readonly {
    ref: string;
    storyId: string;
    stepId: string;
    routeId: string;
  }[];
  storyReadiness?: readonly StoryReadinessReport[];
  acceptanceCompilation?: 'empty' | 'compiled' | 'compilation-gap';
  acceptanceFlows?: readonly DeliveryAcceptanceFlow[];
}

export interface DeliveryStoryCall {
  flow: DeliveryStoryFlow;
  step: DeliveryStoryStepBinding;
  location: StoryStepLocation;
}

type UnavailableKind =
  | 'ambiguous'
  | 'mismatch'
  | 'missing-case'
  | 'missing-source'
  | 'missing-execution'
  | 'missing-compilation'
  | 'missing-route'
  | 'not-analyzed'
  | 'empty'
  | 'compilation-gap'
  | 'fragment'
  | 'waiting-upstream'
  | 'read-only'
  | 'binding-gap';

export type DeliveryOccurrenceGap = { kind: UnavailableKind; message?: string };
type DeliveryOccurrenceResolution =
  | DeliveryOccurrenceGap
  | {
      kind: 'found';
      flowId: string;
      stepRef: string;
      route: DeliveryReviewRoute;
      sequence: number;
    };

export const sameDeliveryOperation = (
  left: Pick<DeliveryCandidateRoute, 'method' | 'path'>,
  right: Pick<DeliveryCandidateRoute, 'method' | 'path'>,
) => left.method === right.method && left.path === right.path;

export const deliveryCaseSource = (item: RouteNegativeCase) =>
  item.origin === 'derived' ? item.derivation : item.counterexample;

function buildIndex(input: DeliveryOccurrenceInput) {
  const { byFlow: flows, byStep: storySteps } = indexStoryFlowSteps(
    input.storyFlows,
    ({ storyId }) => storyId,
  );
  const { byFlow: compiled, byStep: compiledSteps } = indexStoryFlowSteps(
    input.acceptanceFlows ?? [],
    ({ id }) => id,
  );
  const candidatesById = groupDefinedBy(input.candidateRoutes, ({ id }) => id);
  const reviewById = groupDefinedBy(input.reviewRoutes, ({ id }) => id);
  const candidates = new Map<string, DeliveryCandidateRoute>();
  const routes = new Map<string, DeliveryReviewRoute>();
  for (const id of new Set([...reviewById.keys(), ...candidatesById.keys()])) {
    const candidate = uniqueMatch(candidatesById.get(id));
    const review = uniqueMatch(reviewById.get(id));
    if (candidate) candidates.set(id, candidate);
    if (
      (candidatesById.get(id)?.length ?? 0) > 1 ||
      (reviewById.get(id)?.length ?? 0) > 1 ||
      (candidate && review && !sameDeliveryOperation(candidate, review))
    )
      continue;
    const route = review ?? candidate;
    if (route) routes.set(id, route);
  }
  const negativeFlows = new Set<string>();
  const negativeSteps = new Map<string, DeliveryAcceptanceFlow['steps']>();
  for (const [id, matches] of compiled) {
    if (matches.length === 1) {
      const steps = matches[0]!.steps.filter(
        ({ provenance }) => provenance?.purpose === 'negative',
      );
      if (steps.length) {
        negativeFlows.add(id);
        negativeSteps.set(id, steps);
      }
    } else if (
      matches.some(({ steps }) =>
        steps.some(({ provenance }) => provenance?.purpose === 'negative'),
      )
    ) {
      negativeFlows.add(id);
    }
  }
  const defenses = input.preview.negativeDefenses;
  const cases = new Map(
    Object.entries(defenses).map(([id, items]) => [
      id,
      groupDefinedBy(items ?? [], ({ id }) => id),
    ]),
  );
  const readiness = new Map(
    input.storyReadiness?.map(({ storyId, steps }) => [
      storyId,
      groupDefinedBy(steps, ({ stepKey }) => stepKey),
    ]),
  );
  const readBindings = indexStorySteps(input.readBindings ?? []);
  const snapshot = {
    modelId: input.preview.modelId,
    modelDigest: input.modelDigest,
  };
  const callOf = (
    flow: DeliveryStoryFlow,
    step: DeliveryStoryStepBinding,
  ): DeliveryStoryCall => ({
    flow,
    step,
    location: storyStepLocation(snapshot, flow.storyId, step, flow.journey),
  });
  let calls: DeliveryStoryCall[] | undefined;
  let callsByRoute: ReadonlyMap<string, DeliveryStoryCall[]> | undefined;
  let writesByEntity: Map<string, Set<string>> | undefined;
  return {
    routes,
    candidates,
    flows,
    compiled,
    storySteps,
    compiledSteps,
    negativeFlows,
    negativeSteps,
    defenses,
    cases,
    readiness,
    compilation: input.acceptanceCompilation,
    get calls() {
      return (calls ??= input.storyFlows.flatMap((flow) =>
        flow.steps.map((step) => callOf(flow, step)),
      ));
    },
    get callsByRoute() {
      return (callsByRoute ??= groupDefinedBy(
        this.calls,
        ({ step }) => step.routeId ?? undefined,
      ));
    },
    routeBinding(routeId: string) {
      const route = routes.get(routeId);
      return route && { route, selectedForExport: reviewById.has(routeId) };
    },
    structuralWriteBinding(entityId: string) {
      if (!writesByEntity) {
        writesByEntity = new Map();
        for (const list of [input.candidateRoutes, input.reviewRoutes]) {
          for (const { method, entityRef, id } of list) {
            if (method === 'GET') continue;
            const ids = writesByEntity.get(entityRef);
            if (ids) ids.add(id);
            else writesByEntity.set(entityRef, new Set([id]));
          }
        }
      }
      const ids = writesByEntity.get(entityId);
      return ids?.size === 1
        ? this.routeBinding(ids.values().next().value!)
        : undefined;
    },
    storyCall(flowId: string, stepRef: string) {
      const flow = uniqueMatch(flows.get(flowId));
      const step = uniqueMatch(storySteps.get(flowId)?.get(stepRef));
      return flow && step ? callOf(flow, step) : undefined;
    },
    readCalls() {
      return [...readBindings.values()].flatMap((matches) => {
        const binding = uniqueMatch(matches);
        const route = binding && readStoryRoute(binding, routes);
        if (!binding || !route) return [];
        const { storyId, stepId, ref } = binding;
        return [
          {
            route,
            location: storyStepLocation(snapshot, storyId, {
              storyId,
              stepId,
              ref,
              origin: 'read',
            }),
          },
        ];
      });
    },
  };
}

export type DeliveryOccurrenceIndex = ReturnType<typeof buildIndex>;
const indexes = new WeakMap<DeliveryOccurrenceInput, DeliveryOccurrenceIndex>();

/** Share one occurrence index between readers of the same immutable preview. */
export function indexDeliveryOccurrences(
  input: DeliveryOccurrenceInput,
): DeliveryOccurrenceIndex {
  let index = indexes.get(input);
  if (!index) {
    index = buildIndex(input);
    indexes.set(input, index);
  }
  return index;
}

function negativeOccurrences(
  index: DeliveryOccurrenceIndex,
  routeId: string,
  item: RouteNegativeCase,
) {
  const route = index.routes.get(routeId);
  const source = deliveryCaseSource(item);
  const executed = item.occurrence;
  const original = item.sourceOccurrence;
  if (
    !executed ||
    !original ||
    !route ||
    !source ||
    executed.flowId !== item.id ||
    executed.caseId !== item.id ||
    original.caseId !== undefined ||
    executed.routeId !== routeId ||
    executed.flowId === original.flowId ||
    executed.path !== route.path ||
    (executed.method !== route.method &&
      (item.origin !== 'derived' ||
        item.derivation.rule !== 'method.notAllowed')) ||
    original.flowId !== source.sourceFlowId ||
    original.occurrenceId !== source.sourceStepRef
  )
    return;
  return { source, executed, original };
}

export function deliveryNegativeStoryCall(
  index: DeliveryOccurrenceIndex,
  routeId: string,
  item: RouteNegativeCase,
) {
  if (uniqueMatch(index.cases.get(routeId)?.get(item.id)) !== item) return;
  const result = resolveDeliveryOccurrence(index, { routeId, caseId: item.id });
  return result.kind === 'found'
    ? index.storyCall(result.flowId, result.stepRef)
    : undefined;
}

const negativeCasesByCall = new WeakMap<
  DeliveryOccurrenceIndex,
  ReadonlyMap<string, readonly RouteNegativeCase[]>
>();

export function deliveryStoryNegativeCases(
  index: DeliveryOccurrenceIndex,
  { location }: DeliveryStoryCall,
): readonly RouteNegativeCase[] | undefined {
  let cases = negativeCasesByCall.get(index);
  if (!cases) {
    const byCall = new Map<string, RouteNegativeCase[]>();
    for (const [routeId, items] of Object.entries(index.defenses)) {
      for (const item of items ?? []) {
        const call = deliveryNegativeStoryCall(index, routeId, item);
        if (!call) continue;
        const key = storyLocationKey(
          call.location.flowId,
          call.location.stepKey,
        );
        const entries = byCall.get(key);
        if (entries) entries.push(item);
        else byCall.set(key, [item]);
      }
    }
    cases = byCall;
    negativeCasesByCall.set(index, cases);
  }
  return cases.get(storyLocationKey(location.flowId, location.stepKey));
}

export function deliveryCompilationGap(
  index: DeliveryOccurrenceIndex,
  flowId: string,
  step: DeliveryStoryStepBinding,
): DeliveryOccurrenceGap {
  if (step.bindingError)
    return { kind: 'binding-gap', message: step.bindingError };
  if (!step.routeId) return { kind: 'missing-route' };
  const readiness = uniqueMatch(
    index.readiness
      .get(flowId)
      ?.get(step.ref)
      ?.filter(
        ({ stepId, stepSequence }) =>
          stepId === step.stepId && stepSequence === step.sequence,
      ),
  );
  if (readiness?.ownGaps.length)
    return { kind: 'binding-gap', message: readiness.ownGaps[0]!.message };
  if (readiness?.status === 'fragment') return { kind: 'fragment' };
  if (readiness?.status === 'waiting_upstream')
    return { kind: 'waiting-upstream' };
  if (index.compilation === undefined) return { kind: 'not-analyzed' };
  if (index.compilation === 'empty' || index.compilation === 'compilation-gap')
    return { kind: index.compilation };
  return { kind: 'missing-compilation' };
}

export function resolveDeliveryOccurrence(
  index: DeliveryOccurrenceIndex,
  selection: DeliveryOccurrenceTarget,
  domainSteps?: ReadonlyMap<string, readonly DomainAcceptanceStep[]>,
): DeliveryOccurrenceResolution {
  const { routeId, caseId } = selection;
  let { storyId, stepRef } = selection;
  let sourceRouteId = routeId;
  let sourceOccurrence: RouteNegativeCase['sourceOccurrence'];
  let executionAuthor: AcceptanceStep['provenance'];
  if (caseId !== undefined) {
    const matches = index.cases.get(routeId)?.get(caseId);
    if (matches?.length && matches.length > 1) return { kind: 'ambiguous' };
    const item = uniqueMatch(matches);
    if (!item) return { kind: 'missing-case' };
    const linked = negativeOccurrences(index, routeId, item);
    if (!linked) return { kind: 'missing-source' };
    const { executed, source } = linked;
    sourceOccurrence = linked.original;
    const executionFlows = index.compiled.get(executed.flowId);
    const executionSteps = index.negativeSteps.get(executed.flowId);
    const executionMatches = index.compiledSteps
      .get(executed.flowId)
      ?.get(executed.occurrenceId);
    if (
      (executionFlows?.length ?? 0) > 1 ||
      (executionSteps?.length ?? 0) > 1 ||
      (executionMatches?.length ?? 0) > 1
    )
      return { kind: 'ambiguous' };
    const executionStep = uniqueMatch(executionSteps);
    const occurrence = executionStep?.occurrence;
    if (
      !executed.occurrenceId ||
      !executionStep ||
      !occurrence ||
      executionStep.ref !== executed.occurrenceId ||
      occurrence.occurrenceId !== executed.occurrenceId ||
      occurrence.flowId !== executed.flowId ||
      occurrence.caseId !== executed.caseId ||
      occurrence.routeId !== executed.routeId ||
      !sameDeliveryOperation(occurrence, executed) ||
      !sameDeliveryOperation(executionStep, executed)
    )
      return { kind: 'missing-execution' };
    executionAuthor = executionStep.provenance;
    sourceRouteId = sourceOccurrence.routeId;
    if (
      !source?.sourceFlowId ||
      !source.sourceStepRef ||
      (storyId !== undefined && storyId !== source.sourceFlowId) ||
      (stepRef !== undefined && stepRef !== source.sourceStepRef)
    )
      return { kind: 'missing-source' };
    ({ sourceFlowId: storyId, sourceStepRef: stepRef } = source);
  }
  if (!storyId || !stepRef) return { kind: 'mismatch' };

  const flows = index.flows.get(storyId);
  const flow = uniqueMatch(flows);
  const bindings = index.storySteps.get(storyId)?.get(stepRef);
  const compiledFlows = index.compiled.get(storyId);
  const compiledSteps = index.compiledSteps.get(storyId)?.get(stepRef);
  if (
    (flows?.length ?? 0) > 1 ||
    (bindings?.length ?? 0) > 1 ||
    (compiledFlows?.length ?? 0) > 1 ||
    (compiledSteps?.length ?? 0) > 1
  )
    return { kind: 'ambiguous' };
  const step = uniqueMatch(bindings);
  const domainMatches = domainSteps?.get(stepRef);
  if (!flow && (domainMatches?.length ?? 0) > 1) return { kind: 'ambiguous' };
  const binding = flow ? step : uniqueMatch(domainMatches);
  if (!binding)
    return { kind: caseId === undefined ? 'mismatch' : 'missing-source' };
  if (sourceRouteId !== binding.routeId) return { kind: 'mismatch' };
  const route = index.routes.get(sourceRouteId);
  const compiled = uniqueMatch(compiledSteps);
  if (!compiled)
    return step
      ? deliveryCompilationGap(index, storyId, step)
      : { kind: 'missing-compilation' };
  const { occurrence, provenance } = compiled;
  if (provenance?.kind === 'read') return { kind: 'read-only' };
  if (
    !route ||
    !occurrence ||
    occurrence.flowId !== storyId ||
    occurrence.occurrenceId !== stepRef ||
    occurrence.caseId !== undefined ||
    occurrence.routeId !== sourceRouteId ||
    !sameDeliveryOperation(route, occurrence) ||
    !sameDeliveryOperation(route, compiled) ||
    (sourceOccurrence &&
      !sameDeliveryOperation(sourceOccurrence, occurrence)) ||
    !provenance ||
    provenance.purpose !== undefined ||
    (step
      ? flow?.template ||
        step.slot ||
        provenance.kind !== 'story' ||
        provenance.storyId !== step.storyId ||
        provenance.stepRef !== step.stepId ||
        provenance.sourceKind !== step.origin ||
        provenance.journeyId !== (flow?.journey ? storyId : undefined) ||
        provenance.prerequisiteAlias !== step.prerequisiteAlias ||
        !equalJsonData(provenance.callStack, step.callStack)
      : provenance.kind !== 'aggregate' ||
        provenance.storyId !== storyId ||
        canonicalStepRef(storyId, provenance.stepRef) !== stepRef)
  )
    return { kind: 'mismatch' };

  // A negative request has its own occurrence ID but must keep the source call's author.
  if (
    caseId !== undefined &&
    (!executionAuthor || !sameAuthor(provenance, executionAuthor))
  )
    return { kind: 'missing-execution' };

  return {
    kind: 'found',
    flowId: storyId,
    stepRef,
    route,
    sequence: binding.sequence,
  };
}

export function deliveryOccurrenceExample(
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
