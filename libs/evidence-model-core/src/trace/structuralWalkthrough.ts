import {
  compareText,
  isContractContext,
  isEvidenceEntity,
  type DomainModelDocument,
  type EvidenceEntityAST,
} from '@evidence/schema';
import { signingContextsOf } from '../validation/validateRelationship.js';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import {
  buildKeyDataLedger,
  type KeyDataEntry,
} from '../keyData/keyDataLedger.js';
import { digestOf } from '../validation/modelDigest.js';
import type { FmCheckReport } from '../validation/fmCheck.js';
import { flowGapSlot, modelingGapKind } from '../story/flowProgress.js';
import { computeStepHash } from './storyResolver.js';
import type { FlowScenarioTrace, FlowStepTrace } from './types.js';

const lifecycle = {
  rfp: 0,
  proposal: 1,
  contract: 2,
  fulfillment_request: 3,
  fulfillment_confirmation: 4,
  other_evidence: 4,
};
const verbs = {
  rfp: '发出',
  proposal: '提出',
  contract: '签署',
  fulfillment_request: '发起',
  fulfillment_confirmation: '确认',
  other_evidence: '出具',
};

/** Read-only ordered walkthroughs for contract contexts not covered by an authored story. */
export function synthesizeStructuralFlows(
  model: DomainModelDocument,
  report: Pick<FmCheckReport, 'gaps'>,
): FlowScenarioTrace[] {
  const graph = createDomainGraph(model);
  const dataGaps = Map.groupBy(
    buildKeyDataLedger(model).decisionOwed,
    ({ entityRef }) => entityRef,
  );
  return resolveStructuralStoryTraces(graph).map((flow) =>
    completeStructuralStoryTrace(
      flow,
      structuralStoryFindings(flow, graph, report, dataGaps),
    ),
  );
}

export function resolveStructuralStoryTraces(
  graph: DomainGraph,
): FlowScenarioTrace[] {
  const model = graph.document;
  const contexts = model.entities
    .filter(isContractContext)
    .sort((a, b) => compareText(a.id, b.id));
  const covered = new Set(
    model.stories.map(({ primaryContextRef }) => primaryContextRef),
  );
  const authored = new Set(
    model.stories.flatMap(({ steps }) =>
      steps.map(({ workObjectRef }) => workObjectRef),
    ),
  );
  const claimed = new Set<string>();
  const objects = model.entities.filter(isEvidenceEntity);
  const groups: {
    context?: string;
    title: string;
    objects: EvidenceEntityAST[];
  }[] = [];
  for (const context of contexts) {
    const owned = objects.filter(({ contextRef }) => contextRef === context.id);
    const channels = new Set(
      owned.flatMap(({ id }) =>
        graph.incoming(id).flatMap((edge) => {
          const signing = signingContextsOf(edge, graph.getEntity);
          return signing ? [signing.channelId] : [];
        }),
      ),
    );
    const members = [
      ...owned,
      ...objects.filter(
        ({ contextRef }) => contextRef && channels.has(contextRef),
      ),
    ];
    members.forEach(({ id }) => claimed.add(id));
    if (
      !covered.has(context.id) ||
      owned.some(
        ({ id, kind }) => kind === 'fulfillment_request' && !authored.has(id),
      )
    )
      groups.push({
        context: context.id,
        title: `${context.label} · 自动推导流程`,
        objects: members,
      });
  }
  const unscoped = objects.filter(
    ({ id }) => !claimed.has(id) && !authored.has(id),
  );
  if (
    unscoped.length ||
    (!groups.length && !model.stories.length && model.entities.length)
  )
    groups.push({ title: '未归属凭证 · 自动推导流程', objects: unscoped });

  return groups.map(({ context, title, objects }) => {
    const flowId = `structural:${context ?? 'unscoped'}`;
    const ids = new Set(objects.map(({ id }) => id));
    const dependencies = new Map(
      objects.map(({ id }) => [
        id,
        new Set(
          graph
            .outgoing(id)
            .flatMap((edge) =>
              edge.kind === 'references' && ids.has(edge.targetRef)
                ? [edge.targetRef]
                : [],
            ),
        ),
      ]),
    );
    for (const { id, kind } of objects) {
      if (kind !== 'contract') continue;
      for (const edge of graph.incoming(id))
        if (ids.has(edge.sourceRef) && signingContextsOf(edge, graph.getEntity))
          dependencies.get(id)!.add(edge.sourceRef);
    }
    for (const pair of graph.fulfillmentPairs()) {
      for (const { id } of pair.confirmations)
        if (ids.has(pair.request.id))
          dependencies.get(id)?.add(pair.request.id);
    }
    const isRemedy = (id: string) =>
      graph
        .outgoing(id)
        .some(
          ({ flowKind }) => flowKind !== undefined && flowKind !== 'primary',
        );
    const rank = (entity: EvidenceEntityAST) =>
      isRemedy(entity.id) ? 5 : lifecycle[entity.kind];
    const pending = [...objects].sort(
      (a, b) => rank(a) - rank(b) || compareText(a.id, b.id),
    );
    const steps: FlowStepTrace[] = [];
    const ordered = new Set<string>();
    while (pending.length) {
      const next = pending.findIndex(({ id }) =>
        [...dependencies.get(id)!].every((parent) => ordered.has(parent)),
      );
      const [entity] = pending.splice(Math.max(next, 0), 1); // Stable cycle fallback for structural reference loops.
      const { id, kind, label, contextRef, responsibleRoleRef, roleRefs } =
        entity!;
      const fingerprint = {
        entityId: id,
        entityKind: kind,
        actorRef: responsibleRoleRef ?? roleRefs?.[0] ?? '',
        ...(roleRefs?.[1] && { targetActorRef: roleRefs[1] }),
        activity: verbs[kind],
        values: {},
        basedOn: [...dependencies.get(id)!]
          .filter((dep) => ordered.has(dep))
          .sort()
          .map((dep) => `${flowId}#${dep}`),
      };
      ordered.add(id);
      steps.push({
        ...fingerprint,
        entityLabel: label,
        storyId: flowId,
        stepId: id,
        ref: `${flowId}#${id}`,
        origin: 'local',
        sequence: steps.length + 1,
        stepHash: computeStepHash(fingerprint),
        contextRef,
        responsibleRoleRef,
        gaps: [],
      });
    }
    return {
      source: 'structural',
      flowId,
      flowTitle: title,
      kind: 'primary',
      primaryContextRef: context,
      involvedContextRefs: [
        ...new Set(
          steps.flatMap(({ contextRef }) => (contextRef ? [contextRef] : [])),
        ),
      ].sort(),
      involvedRoleRefs: [
        ...new Set(
          steps.flatMap(({ actorRef, targetActorRef }) =>
            [actorRef, targetActorRef].filter((ref): ref is string =>
              Boolean(ref),
            ),
          ),
        ),
      ].sort(),
      fixtures: [],
      steps,
      traceDigest: digestOf(steps),
    };
  });
}

export function structuralStoryFindings(
  flow: FlowScenarioTrace,
  graph: DomainGraph,
  report: Pick<FmCheckReport, 'gaps'>,
  dataGaps: ReadonlyMap<string, readonly KeyDataEntry[]>,
) {
  const { flowId, primaryContextRef: context } = flow;
  const steps = report.gaps.length
    ? flow.steps.map((step) => {
        const id = step.entityId;
        const edgeIds = new Set(
          [...graph.outgoing(id), ...graph.incoming(id)].map(({ id }) => id),
        );
        const gaps = report.gaps.filter(
          (gap) =>
            gap.startsWith(`${id}:`) ||
            gap.startsWith(`${id}.`) ||
            (context && gap.startsWith(`${context}:`)) ||
            edgeIds.has(gap.split(':', 1)[0]!),
        );
        return gaps.length ? { ...step, gaps } : step;
      })
    : flow.steps;
  const gapSlots = steps.flatMap((step) => [
    ...step.gaps
      .toSorted()
      .map((gap) =>
        flowGapSlot(
          flowId,
          step,
          modelingGapKind(gap),
          gap.slice(gap.indexOf(':') + 1).trim(),
        ),
      ),
    ...(step.entityKind === 'fulfillment_request' &&
    !graph.breachOutcomesOf(step.entityId).length
      ? [
          flowGapSlot(
            flowId,
            step,
            'missing_breach',
            '尚未明确未完成时的后续业务处置',
          ),
        ]
      : []),
    ...(dataGaps.get(step.entityId) ?? []).map(({ attribute }) =>
      flowGapSlot(
        flowId,
        step,
        'missing_data_source',
        '当前字段的数据来源尚待确认',
        attribute,
      ),
    ),
  ]);
  return {
    prefixProgress: { compiledCount: 0, totalCount: steps.length },
    steps,
    gapSlots,
  };
}

export function completeStructuralStoryTrace(
  flow: FlowScenarioTrace,
  findings: Pick<FlowScenarioTrace, 'steps' | 'prefixProgress' | 'gapSlots'>,
): FlowScenarioTrace {
  return {
    ...flow,
    ...findings,
    traceDigest: findings.steps.some(({ gaps }) => gaps.length)
      ? digestOf(findings.steps)
      : flow.traceDigest,
  };
}
