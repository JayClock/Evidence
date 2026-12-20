import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import { canonicalStepRef, groupDefinedBy } from '@evidence/schema';
import type {
  DeliveryAcceptanceFlow,
  DeliveryStoryStepBinding,
  LiveDeliveryPreview,
  RouteNegativeCase,
} from '@evidence/desktop-contracts/delivery';
import type {
  AcceptanceReceipt,
  AcceptanceReceipts,
} from './acceptanceReceipts';

export type AcceptanceCaseFilter = 'all' | 'positive' | 'negative';

export interface AcceptanceCaseSelection {
  storyId: string;
  stepRef: string;
  caseId?: string;
}

type CompiledStep = DeliveryAcceptanceFlow['steps'][number];
type Route = LiveDeliveryPreview['candidateRoutes'][number];

interface TargetSelection {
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

interface TargetResult {
  target?: { storyId: string; intent: ChainStepOpenIntent };
  unavailableReason?: string;
  receipt?: AcceptanceReceipt;
  inSession?: boolean;
}

type AcceptanceCase = TargetResult & {
  selection: AcceptanceCaseSelection;
  title: string;
  route?: Pick<Route, 'method' | 'path'>;
  expectedStatus?: number;
  sequence?: number;
} & (
    | { type: 'positive'; compiled?: CompiledStep }
    | { type: 'negative'; evidence: RouteNegativeCase }
  );

const mismatch = '验收步骤与当前接口绑定不一致。';
const noSource = '反例缺少可验证的来源步骤。';
const noCompilation = '尚未生成此步骤的验收请求。';
const ambiguous = '验收目标存在多个匹配项，请重新选择。';

function unique<T>(items: readonly T[] | undefined): T | undefined {
  return items?.length === 1 ? items[0] : undefined;
}

const negativeSource = (item: RouteNegativeCase) =>
  item.origin === 'derived' ? item.derivation : item.counterexample;

const sameOperation = (
  left: Pick<Route, 'method' | 'path'>,
  right: Pick<Route, 'method' | 'path'>,
) => left.method === right.method && left.path === right.path;

export const acceptanceCaseKey = ({
  storyId,
  stepRef,
  caseId,
}: AcceptanceCaseSelection) => JSON.stringify([storyId, stepRef, caseId]);

function acceptanceIndex(analysis: LiveDeliveryPreview) {
  const routes = new Map(
    [...analysis.reviewRoutes, ...analysis.candidateRoutes].map((route) => [
      route.id,
      route,
    ]),
  );
  return {
    routes,
    flows: groupDefinedBy(analysis.storyFlows, ({ storyId }) => storyId),
    compiled: groupDefinedBy(analysis.acceptanceFlows ?? [], ({ id }) => id),
    compilation: analysis.acceptanceCompilation,
    readiness: new Map(
      analysis.storyReadiness?.map((report) => [report.storyId, report]),
    ),
    defenses: analysis.preview.negativeDefenses,
  };
}

type AcceptanceIndex = ReturnType<typeof acceptanceIndex>;

function compilationGap(
  index: AcceptanceIndex,
  storyId: string,
  step: DeliveryStoryStepBinding,
) {
  if (step.bindingError) return step.bindingError;
  if (!step.routeId) return '该步骤尚未绑定路由。';
  const readiness = index.readiness
    .get(storyId)
    ?.steps.find(
      ({ stepKey, stepId, stepSequence }) =>
        stepKey === step.ref &&
        stepId === step.stepId &&
        stepSequence === step.sequence,
    );
  if (readiness?.ownGaps.length) return readiness.ownGaps[0]!.message;
  if (readiness?.status === 'fragment') return '该步骤目前仅编译为可复用片段。';
  if (readiness?.status === 'waiting_upstream')
    return '该步骤在验收前沿之后，等待前序补齐。';
  if (index.compilation === undefined) return '尚未分析验收请求。';
  if (index.compilation === 'empty') return '当前验收计划为空。';
  if (index.compilation === 'compilation-gap')
    return '当前模型存在验收编译缺口。';
  return noCompilation;
}

function resolveTarget(
  index: AcceptanceIndex,
  selection: TargetSelection,
  receipts?: AcceptanceReceipts | null,
  domainSteps?: ReadonlyMap<string, readonly DomainAcceptanceStep[]>,
): TargetResult {
  const { routeId, caseId } = selection;
  let { storyId, stepRef } = selection;
  let sourceRouteId = routeId;
  let sourceOccurrence: RouteNegativeCase['sourceOccurrence'];
  if (caseId !== undefined) {
    const matches = index.defenses[routeId]?.filter(({ id }) => id === caseId);
    if (matches && matches.length > 1) return { unavailableReason: ambiguous };
    const item = unique(matches);
    if (!item) return { unavailableReason: '反例已失效，请重新选择。' };
    const route = index.routes.get(routeId);
    const source = negativeSource(item);
    const executed = item.occurrence;
    sourceOccurrence = item.sourceOccurrence;
    if (
      !executed ||
      !sourceOccurrence ||
      !route ||
      executed.flowId !== caseId ||
      executed.caseId !== caseId ||
      sourceOccurrence.caseId !== undefined ||
      executed.routeId !== routeId ||
      executed.flowId === sourceOccurrence.flowId ||
      executed.path !== route.path ||
      (executed.method !== route.method &&
        (item.origin !== 'derived' ||
          item.derivation.rule !== 'method.notAllowed')) ||
      sourceOccurrence.flowId !== source?.sourceFlowId ||
      sourceOccurrence.occurrenceId !== source.sourceStepRef
    )
      return { unavailableReason: noSource };
    const executionFlows = index.compiled.get(executed.flowId);
    const executionSteps = unique(executionFlows)?.steps.filter(
      ({ provenance }) => provenance?.purpose === 'negative',
    );
    if ((executionFlows?.length ?? 0) > 1 || (executionSteps?.length ?? 0) > 1)
      return { unavailableReason: ambiguous };
    const executionStep = unique(executionSteps);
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
      !sameOperation(occurrence, executed) ||
      !sameOperation(executionStep, executed)
    )
      return { unavailableReason: '反例缺少可验证的执行步骤。' };
    sourceRouteId = sourceOccurrence.routeId;
    if (
      !source?.sourceFlowId ||
      !source.sourceStepRef ||
      (storyId !== undefined && storyId !== source.sourceFlowId) ||
      (stepRef !== undefined && stepRef !== source.sourceStepRef)
    )
      return { unavailableReason: noSource };
    ({ sourceFlowId: storyId, sourceStepRef: stepRef } = source);
  }
  if (!storyId || !stepRef) return { unavailableReason: mismatch };

  const flows = index.flows.get(storyId);
  const flow = unique(flows);
  const bindings = flow?.steps.filter(({ ref }) => ref === stepRef);
  const compiledFlows = index.compiled.get(storyId);
  const compiledSteps = unique(compiledFlows)?.steps.filter(
    ({ ref }) => ref === stepRef,
  );
  if (
    (flows?.length ?? 0) > 1 ||
    (bindings?.length ?? 0) > 1 ||
    (compiledFlows?.length ?? 0) > 1 ||
    (compiledSteps?.length ?? 0) > 1
  )
    return { unavailableReason: ambiguous };
  const step = unique(bindings);
  const domainMatches = domainSteps?.get(stepRef);
  if (!flow && (domainMatches?.length ?? 0) > 1)
    return { unavailableReason: ambiguous };
  const binding = flow ? step : unique(domainMatches);
  if (!binding)
    return { unavailableReason: caseId === undefined ? mismatch : noSource };
  if (sourceRouteId !== binding.routeId) return { unavailableReason: mismatch };
  const route = index.routes.get(sourceRouteId);
  const compiled = unique(compiledSteps);
  if (!compiled)
    return {
      unavailableReason: step
        ? compilationGap(index, storyId, step)
        : noCompilation,
    };
  const { occurrence, provenance } = compiled;
  if (provenance?.kind === 'read')
    return { unavailableReason: '此验收请求仅供查阅。' };
  if (
    !route ||
    !occurrence ||
    occurrence.flowId !== storyId ||
    occurrence.occurrenceId !== stepRef ||
    occurrence.caseId !== undefined ||
    occurrence.routeId !== sourceRouteId ||
    !sameOperation(route, occurrence) ||
    !sameOperation(route, compiled) ||
    (sourceOccurrence && !sameOperation(sourceOccurrence, occurrence)) ||
    !provenance ||
    provenance.purpose !== undefined ||
    (step
      ? flow?.template ||
        step.slot ||
        provenance.kind !== 'story' ||
        provenance.storyId !== step.storyId ||
        provenance.stepRef !== step.stepId ||
        provenance.sourceKind !== step.origin ||
        provenance.journeyId !== (flow?.journey ? storyId : undefined)
      : provenance.kind !== 'aggregate' ||
        provenance.storyId !== storyId ||
        canonicalStepRef(storyId, provenance.stepRef) !== stepRef)
  )
    return { unavailableReason: mismatch };

  const inSession = receipts?.flowId === storyId;
  const runtimeStep = inSession
    ? unique(
        receipts.steps.filter(
          (item) =>
            item.ref === stepRef &&
            item.routeId === sourceRouteId &&
            sameOperation(item, route),
        ),
      )
    : undefined;
  if (
    inSession &&
    (!runtimeStep ||
      (caseId !== undefined && !runtimeStep.caseIds.includes(caseId)))
  )
    return { inSession, unavailableReason: '当前联调会话中缺少此用例绑定。' };

  // A counterexample may fail during its prerequisites. Its receipt identifies
  // the isolated case flow even when the final request was never reached.
  const receipt = runtimeStep
    ? caseId === undefined
      ? runtimeStep.receipt
      : receipts?.caseReceipts.get(caseId)
    : undefined;
  const intentBinding = {
    stepRef,
    sequence: binding.sequence,
    routeId: sourceRouteId,
  };
  return {
    inSession,
    target: {
      storyId,
      intent:
        caseId === undefined
          ? { ...intentBinding, mode: 'positive' }
          : { ...intentBinding, mode: 'negative', caseId },
    },
    ...(receipt && { receipt }),
  };
}

export function resolveAcceptanceTarget(
  analysis: LiveDeliveryPreview,
  selection: TargetSelection,
  receipts?: AcceptanceReceipts | null,
) {
  return resolveTarget(acceptanceIndex(analysis), selection, receipts);
}

export function acceptanceCasesOf(
  analysis: LiveDeliveryPreview,
  {
    storyId,
    filter,
    receipts,
    domainSteps,
  }: {
    storyId: string | null;
    filter: AcceptanceCaseFilter;
    receipts?: AcceptanceReceipts | null | undefined;
    domainSteps?: readonly DomainAcceptanceStep[] | undefined;
  },
) {
  const index = acceptanceIndex(analysis);
  const flowIds = new Set([...index.flows.keys(), ...index.compiled.keys()]);
  if (storyId) flowIds.add(storyId);
  const negativeFlowIds = new Set(
    [...index.compiled.entries()]
      .filter(([, flows]) =>
        flows.some(({ steps }) =>
          steps.some(({ provenance }) => provenance?.purpose === 'negative'),
        ),
      )
      .map(([id]) => id),
  );
  const positiveFlowIds = new Set(
    [...flowIds].filter((id) => !negativeFlowIds.has(id)),
  );
  const visibleFlows = storyId
    ? positiveFlowIds.has(storyId)
      ? [storyId]
      : []
    : [...positiveFlowIds];
  const domainBindings = groupDefinedBy(domainSteps ?? [], ({ ref }) => ref);
  const positives: AcceptanceCase[] = [];
  for (const id of visibleFlows) {
    const flow = unique(index.flows.get(id));
    const compiledSteps = groupDefinedBy(
      unique(index.compiled.get(id))?.steps ?? [],
      ({ ref }) => ref,
    );
    const domain = id === storyId && !flow ? domainBindings : undefined;
    const bound = new Map(flow?.steps.map((step) => [step.ref, step]));
    for (const stepRef of new Set([
      ...bound.keys(),
      ...(domain?.keys() ?? []),
      ...(compiledSteps?.keys() ?? []),
    ])) {
      const step = bound.get(stepRef);
      const compiled = unique(compiledSteps.get(stepRef));
      const domainStep = domain?.get(stepRef)?.[0];
      const routeId = step?.routeId ?? domainStep?.routeId;
      const selection = { storyId: id, stepRef };
      const result = routeId
        ? resolveTarget(index, { ...selection, routeId }, receipts, domain)
        : {
            unavailableReason: step
              ? compilationGap(index, id, step)
              : '此验收请求仅供查阅。',
          };
      const route =
        compiled ?? (routeId ? index.routes.get(routeId) : undefined);
      const expectedStatus = compiled?.status ?? step?.expectedStatus;
      const sequence = step?.sequence ?? domainStep?.sequence;
      positives.push({
        type: 'positive',
        title: step ? `${step.activity}《${step.workObjectLabel}》` : stepRef,
        selection,
        ...(route && { route }),
        ...(sequence !== undefined && { sequence }),
        ...(expectedStatus !== undefined && { expectedStatus }),
        ...(compiled && { compiled }),
        ...result,
      });
    }
  }
  const visibleIds = new Set(visibleFlows);
  const negatives: AcceptanceCase[] = [];
  for (const [routeId, items] of Object.entries(index.defenses)) {
    for (const item of items ?? []) {
      const source = negativeSource(item);
      if (!source || !visibleIds.has(source.sourceFlowId)) continue;
      const { sourceFlowId, sourceStepRef } = source;
      const flow = unique(index.flows.get(sourceFlowId));
      const domain =
        sourceFlowId === storyId && !flow ? domainBindings : undefined;
      const binding = flow
        ? unique(flow.steps.filter(({ ref }) => ref === sourceStepRef))
        : unique(domain?.get(sourceStepRef));
      if (!binding) continue;
      const selection = {
        storyId: sourceFlowId,
        stepRef: sourceStepRef,
        caseId: item.id,
      };
      const route = item.occurrence ?? index.routes.get(routeId);
      negatives.push({
        type: 'negative',
        title: item.title,
        selection,
        expectedStatus: item.status,
        evidence: item,
        ...(route && { route }),
        sequence: binding.sequence,
        ...resolveTarget(index, { ...selection, routeId }, receipts, domain),
      });
    }
  }
  const byStep = groupDefinedBy(negatives, ({ selection }) =>
    acceptanceCaseKey({
      storyId: selection.storyId,
      stepRef: selection.stepRef,
    }),
  );
  return {
    flows: [...positiveFlowIds].map((id) => ({
      id,
      title: unique(index.flows.get(id))?.title ?? id,
    })),
    counts: {
      all: positives.length + negatives.length,
      positive: positives.length,
      negative: negatives.length,
    },
    cases:
      filter === 'all'
        ? positives.flatMap((item) => [
            item,
            ...(byStep.get(acceptanceCaseKey(item.selection)) ?? []),
          ])
        : filter === 'positive'
          ? positives
          : negatives,
  };
}
