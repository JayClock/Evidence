import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import {
  deliveryCaseSource,
  deliveryCompilationGap,
  indexDeliveryOccurrences,
  resolveDeliveryOccurrence,
  sameDeliveryOperation,
  type DeliveryAcceptanceFlow,
  type DeliveryOccurrenceGap,
  type DeliveryOccurrenceIndex,
  type DeliveryOccurrenceTarget,
  type DomainAcceptanceStep,
} from '@evidence/acceptance-compiler';
import { uniqueMatch } from '@evidence/model-core';
import { groupDefinedBy } from '@evidence/schema';
import type {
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

const gapLabels = {
  mismatch: '验收步骤与当前接口绑定不一致。',
  'missing-source': '反例缺少可验证的来源步骤。',
  'missing-compilation': '尚未生成此步骤的验收请求。',
  ambiguous: '验收目标存在多个匹配项，请重新选择。',
  'missing-case': '反例已失效，请重新选择。',
  'missing-execution': '反例缺少可验证的执行步骤。',
  'read-only': '此验收请求仅供查阅。',
  'missing-route': '该步骤尚未绑定路由。',
  fragment: '该步骤目前仅编译为可复用片段。',
  'waiting-upstream': '该步骤在验收前沿之后，等待前序补齐。',
  'not-analyzed': '尚未分析验收请求。',
  empty: '当前验收计划为空。',
  'compilation-gap': '当前模型存在验收编译缺口。',
  'binding-gap': '验收步骤与当前接口绑定不一致。',
} satisfies Record<DeliveryOccurrenceGap['kind'], string>;

const gapLabel = ({ kind, message }: DeliveryOccurrenceGap) =>
  message ?? gapLabels[kind];

export const acceptanceCaseKey = ({
  storyId,
  stepRef,
  caseId,
}: AcceptanceCaseSelection) => JSON.stringify([storyId, stepRef, caseId]);

function resolveTarget(
  index: DeliveryOccurrenceIndex,
  selection: DeliveryOccurrenceTarget,
  receipts?: AcceptanceReceipts | null,
  domainSteps?: ReadonlyMap<string, readonly DomainAcceptanceStep[]>,
): TargetResult {
  const resolution = resolveDeliveryOccurrence(index, selection, domainSteps);
  if (resolution.kind !== 'found')
    return { unavailableReason: gapLabel(resolution) };
  const { flowId: storyId, stepRef, route, sequence } = resolution;
  const { caseId } = selection;
  const inSession = receipts?.flowId === storyId;
  const runtimeStep = inSession
    ? uniqueMatch(
        receipts.steps.filter(
          (item) =>
            item.ref === stepRef &&
            item.routeId === route.id &&
            sameDeliveryOperation(item, route),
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
    sequence,
    routeId: route.id,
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
  selection: DeliveryOccurrenceTarget,
  receipts?: AcceptanceReceipts | null,
) {
  return resolveTarget(indexDeliveryOccurrences(analysis), selection, receipts);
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
  const index = indexDeliveryOccurrences(analysis);
  const flowIds = new Set([...index.flows.keys(), ...index.compiled.keys()]);
  if (storyId) flowIds.add(storyId);
  const positiveFlowIds = new Set(
    [...flowIds].filter((id) => !index.negativeFlows.has(id)),
  );
  const visibleFlows = storyId
    ? positiveFlowIds.has(storyId)
      ? [storyId]
      : []
    : [...positiveFlowIds];
  const domainBindings = groupDefinedBy(domainSteps ?? [], ({ ref }) => ref);
  const positives: AcceptanceCase[] = [];
  for (const id of visibleFlows) {
    const flow = uniqueMatch(index.flows.get(id));
    const compiledSteps = index.compiledSteps.get(id);
    const domain = id === storyId && !flow ? domainBindings : undefined;
    const bound = index.storySteps.get(id);
    for (const stepRef of new Set([
      ...(bound?.keys() ?? []),
      ...(domain?.keys() ?? []),
      ...(compiledSteps?.keys() ?? []),
    ])) {
      const step = uniqueMatch(bound?.get(stepRef));
      const compiled = uniqueMatch(compiledSteps?.get(stepRef));
      const domainStep = uniqueMatch(domain?.get(stepRef));
      const routeId = step?.routeId ?? domainStep?.routeId;
      const selection = { storyId: id, stepRef };
      const result = routeId
        ? resolveTarget(index, { ...selection, routeId }, receipts, domain)
        : {
            unavailableReason: step
              ? gapLabel(deliveryCompilationGap(index, id, step))
              : (bound?.get(stepRef)?.length ??
                    domain?.get(stepRef)?.length ??
                    0) > 1
                ? gapLabels.ambiguous
                : gapLabels['read-only'],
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
      const source = deliveryCaseSource(item);
      if (!source || !visibleIds.has(source.sourceFlowId)) continue;
      const { sourceFlowId, sourceStepRef } = source;
      const flow = uniqueMatch(index.flows.get(sourceFlowId));
      const domain =
        sourceFlowId === storyId && !flow ? domainBindings : undefined;
      const binding = flow
        ? uniqueMatch(index.storySteps.get(sourceFlowId)?.get(sourceStepRef))
        : uniqueMatch(domain?.get(sourceStepRef));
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
      title: uniqueMatch(index.flows.get(id))?.title ?? id,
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
