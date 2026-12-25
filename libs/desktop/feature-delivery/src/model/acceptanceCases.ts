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
import {
  canonicalStepRef,
  groupDefinedBy,
  type DomainModelDocument,
} from '@evidence/schema';
import type {
  LiveDeliveryPreview,
  RouteNegativeCase,
} from '@evidence/desktop-contracts/delivery';
import {
  receiptSource,
  type AcceptanceReceipt,
  type AcceptanceReceipts,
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
  receiptSource?: 'backend' | 'stub';
  prerequisiteReceipt?: boolean;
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
  const executedRef =
    caseId === undefined
      ? stepRef
      : uniqueMatch(index.cases.get(route.id)?.get(caseId))?.occurrence
          ?.occurrenceId;
  const prerequisiteReceipt =
    receipt?.requestRef !== undefined && receipt.requestRef !== executedRef;
  const source =
    receipt && !prerequisiteReceipt
      ? receiptSource(receipts?.target, route.contextRef)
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
    ...(source && { receiptSource: source }),
    ...(prerequisiteReceipt && { prerequisiteReceipt }),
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
    document,
  }: {
    storyId: string | null;
    filter: AcceptanceCaseFilter;
    receipts?: AcceptanceReceipts | null | undefined;
    domainSteps?: readonly DomainAcceptanceStep[] | undefined;
    document?: DomainModelDocument | undefined;
  },
) {
  const index = indexDeliveryOccurrences(analysis);
  const domainStories = new Map(
    document?.domainStories?.map((flow) => [flow.id, flow]),
  );
  const readTitles = new Map(
    document?.readStories.map(({ id, title }) => [id, title]),
  );
  const entityLabels = new Map(
    document?.entities.map(({ id, label }) => [id, label]),
  );
  const flowIds = new Set([
    ...index.flows.keys(),
    ...domainStories.keys(),
    ...index.compiled.keys(),
  ]);
  if (storyId) flowIds.add(storyId);
  const positiveFlowIds = new Set(
    [...flowIds].filter((id) => !index.negativeFlows.has(id)),
  );
  const visibleFlows = storyId
    ? positiveFlowIds.has(storyId)
      ? [storyId]
      : []
    : [...positiveFlowIds];
  const domainBindings = new Map<
    string,
    ReadonlyMap<string, readonly DomainAcceptanceStep[]>
  >();
  const positives: AcceptanceCase[] = [];
  let businessSteps = 0;
  let compiledRequests = 0;
  for (const id of visibleFlows) {
    const flow = uniqueMatch(index.flows.get(id));
    const compiledSteps = index.compiledSteps.get(id);
    const domainStory = domainStories.get(id);
    const domain = flow
      ? undefined
      : groupDefinedBy(
          (id === storyId ? domainSteps : undefined) ??
            domainStory?.steps.map((step, index) => ({
              ref: canonicalStepRef(id, step.id),
              sequence: index + 1,
              routeId: `route.${step.operation}.${step.entityRef}`,
            })) ??
            [],
          ({ ref }) => ref,
        );
    if (domain?.size) domainBindings.set(id, domain);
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
      const domainSource =
        domainStep && domainStory?.steps[domainStep.sequence - 1];
      if (step || domainStep) businessSteps++;
      if (compiled) compiledRequests++;
      positives.push({
        type: 'positive',
        title: step
          ? `${step.activity}《${step.workObjectLabel}》`
          : domainSource
            ? (entityLabels.get(domainSource.entityRef) ??
              domainSource.entityRef)
            : stepRef,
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
      const domain = domainBindings.get(sourceFlowId);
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
  const receiptsBySource = { backend: 0, stub: 0 };
  for (const rows of [positives, negatives]) {
    for (const { receiptSource, receipt } of rows) {
      if (receiptSource && receipt?.status !== undefined && !receipt.skipped)
        receiptsBySource[receiptSource]++;
    }
  }
  const byStep = groupDefinedBy(negatives, ({ selection }) =>
    acceptanceCaseKey({
      storyId: selection.storyId,
      stepRef: selection.stepRef,
    }),
  );
  return {
    flows: [...positiveFlowIds].map((id) => {
      const flow = uniqueMatch(index.flows.get(id));
      const domain = domainStories.get(id);
      const readTitle = readTitles.get(id);
      return {
        id,
        title: flow?.title ?? domain?.title ?? readTitle ?? id,
        group: flow?.journey
          ? '业务旅程'
          : flow?.template
            ? '故事片段'
            : flow?.kind === 'breach_branch'
              ? '违约分支'
              : flow
                ? '业务故事'
                : domain
                  ? '领域生命周期'
                  : readTitle
                    ? '查阅故事'
                    : '其他流程',
      };
    }),
    receiptsBySource,
    counts: {
      all: positives.length + negatives.length,
      positive: positives.length,
      negative: negatives.length,
      businessSteps,
      requests: compiledRequests,
    },
    cases:
      filter === 'all'
        ? positives.flatMap((item) => [
            item,
            ...(byStep.get(acceptanceCaseKey(item.selection)) ?? []),
          ])
        : filter === 'positive'
          ? positives
          : Array.from(
              groupDefinedBy(
                negatives,
                ({ selection }) => selection.storyId,
              ).values(),
            ).flat(),
  };
}
