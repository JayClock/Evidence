import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import { groupDefinedBy } from '@evidence/schema';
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
    flows: new Map(analysis.storyFlows.map((flow) => [flow.storyId, flow])),
    compiled: new Map(
      analysis.acceptanceFlows?.map(({ id, steps }) => [
        id,
        new Map(steps.map((step) => [step.ref, step])),
      ]),
    ),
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
      ({ stepId, stepSequence }) =>
        stepId === step.stepId && stepSequence === step.sequence,
    );
  if (readiness?.ownGaps.length) return readiness.ownGaps[0]!.message;
  if (readiness?.status === 'fragment') return '该步骤目前仅编译为可复用片段。';
  if (readiness?.status === 'waiting_upstream')
    return '该步骤在验收前沿之后，等待前序补齐。';
  return noCompilation;
}

function resolveTarget(
  index: AcceptanceIndex,
  selection: TargetSelection,
  receipts?: AcceptanceReceipts | null,
  domainSteps?: ReadonlyMap<string, DomainAcceptanceStep>,
): TargetResult {
  const { routeId, caseId } = selection;
  let { storyId, stepRef } = selection;
  if (caseId !== undefined) {
    const item = index.defenses[routeId]?.find(({ id }) => id === caseId);
    if (!item) return { unavailableReason: '反例已失效，请重新选择。' };
    const source = negativeSource(item);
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

  const flow = index.flows.get(storyId);
  const step = flow?.steps.find(({ ref }) => ref === stepRef);
  const binding = flow ? step : domainSteps?.get(stepRef);
  if (!binding)
    return { unavailableReason: caseId === undefined ? mismatch : noSource };
  if (routeId !== binding.routeId) return { unavailableReason: mismatch };
  const route = index.routes.get(routeId);
  const compiled = index.compiled.get(storyId)?.get(stepRef);
  if (!compiled)
    return {
      unavailableReason: step
        ? compilationGap(index, storyId, step)
        : noCompilation,
    };
  if (!route || !sameOperation(route, compiled))
    return { unavailableReason: mismatch };

  const inSession = receipts?.flowId === storyId;
  const runtimeStep = inSession
    ? receipts.steps.find(
        (item) =>
          item.ref === stepRef &&
          item.routeId === routeId &&
          sameOperation(item, route),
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
  const intentBinding = { stepRef, sequence: binding.sequence, routeId };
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
  const visibleFlows = storyId ? [storyId] : [...flowIds];
  const domainBindings = new Map(domainSteps?.map((step) => [step.ref, step]));
  const positives: AcceptanceCase[] = [];
  for (const id of visibleFlows) {
    const flow = index.flows.get(id);
    const compiledSteps = index.compiled.get(id);
    const domain = id === storyId && !flow ? domainBindings : undefined;
    const bound = new Map(flow?.steps.map((step) => [step.ref, step]));
    for (const stepRef of new Set([
      ...bound.keys(),
      ...(domain?.keys() ?? []),
      ...(compiledSteps?.keys() ?? []),
    ])) {
      const step = bound.get(stepRef);
      const compiled = compiledSteps?.get(stepRef);
      const domainStep = domain?.get(stepRef);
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
      const flow = index.flows.get(sourceFlowId);
      const domain =
        sourceFlowId === storyId && !flow ? domainBindings : undefined;
      const binding = flow
        ? flow.steps.find(({ ref }) => ref === sourceStepRef)
        : domain?.get(sourceStepRef);
      if (!binding || binding.routeId !== routeId) continue;
      const selection = {
        storyId: sourceFlowId,
        stepRef: sourceStepRef,
        caseId: item.id,
      };
      const route = index.routes.get(routeId);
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
    flows: [...flowIds].map((id) => ({
      id,
      title: index.flows.get(id)?.title ?? id,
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
