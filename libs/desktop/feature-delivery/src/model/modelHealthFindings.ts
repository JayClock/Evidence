import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import {
  inspectModelHealth,
  formatBusinessQuantity,
  pendingAssumptionsOf,
  type DomainGraph,
  type SensorIssue,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import type { ValidationResult } from '@evidence/schema';
import type {
  AcceptanceSyncStatus,
  DeliverySyncStatus,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';

export type HealthFinding = {
  id: string;
  label: string;
  detail?: string;
  category?: 'example' | 'rule' | 'assumption';
  assumptionId?: string;
  gapKind?: string;
  blocking: boolean;
  entityId?: string;
  story?: {
    flowId: string;
    sequence: number;
    stepId: string;
    stepRef?: string;
    ownerId?: string;
  };
  ruleId?: string;
  routeIds?: readonly string[];
  repair?: 'example' | 'rule' | 'retry' | 'inquiry' | 'simulate';
  sensor?: SensorIssue;
  prompt?: string;
};

export type HealthAction = 'locate' | 'restore' | 'repair' | 'debug';

export function indexFindingsByStep(
  findings: readonly HealthFinding[],
  flows: readonly FlowScenarioTrace[] = [],
) {
  const index = new Map<string, Map<number, HealthFinding[]>>();
  const byEntity = new Map<string, HealthFinding[]>();
  for (const finding of findings) {
    const { blocking, story, entityId, repair, sensor } = finding;
    if (
      story ||
      !entityId ||
      repair !== 'rule' ||
      (!blocking && !sensor?.negativeCoverage)
    )
      continue;
    const items = byEntity.get(entityId) ?? [];
    items.push(finding);
    byEntity.set(entityId, items);
  }
  const add = (flowId: string, sequence: number, finding: HealthFinding) => {
    const steps = index.get(flowId) ?? new Map<number, HealthFinding[]>();
    const items = steps.get(sequence) ?? [];
    if (!items.some(({ id }) => id === finding.id)) items.push(finding);
    steps.set(sequence, items);
    index.set(flowId, steps);
  };
  for (const finding of findings) {
    if (finding.blocking && finding.story)
      add(finding.story.flowId, finding.story.sequence, finding);
  }
  for (const { flowId, steps, journey } of flows)
    for (const step of steps) {
      if (!journey && step.origin !== 'local') continue;
      for (const finding of byEntity.get(step.entityId) ?? [])
        add(flowId, step.sequence, finding);
    }
  return index;
}

const uuid = /[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/gi;
const businessText = (message: string, graph: DomainGraph, fallback: string) =>
  /[\u3400-\u9fff]/u.test(message)
    ? message
        .replace(uuid, (id) => graph.getEntity(id)?.label ?? '相关对象')
        .replace(/\b[A-Z][A-Z\d]*(?:_[A-Z\d]+)+\b/g, '检查项')
    : fallback;

export function modelHealthFindings({
  graph,
  validation,
  analysis,
  sensorIssues,
  sync,
  acceptance,
}: {
  graph: DomainGraph;
  validation: ValidationResult;
  analysis: LiveDeliveryPreview | null;
  sensorIssues: readonly SensorIssue[];
  sync: DeliverySyncStatus | null | undefined;
  acceptance: AcceptanceSyncStatus | null | undefined;
}): HealthFinding[] {
  const findings = new Map<string, HealthFinding>();
  const seenIds = new Set<string>();
  const add = (issue: HealthFinding) => {
    if (seenIds.has(issue.id)) return;
    seenIds.add(issue.id);
    const key = JSON.stringify([
      issue.assumptionId,
      issue.story?.flowId,
      issue.story?.sequence,
      issue.entityId,
      issue.ruleId,
      issue.label,
    ]);
    const existing = findings.get(key);
    if (!existing || (issue.blocking && !existing.blocking))
      findings.set(key, issue);
  };
  for (const [position, issue] of validation.issues.entries()) {
    const entity = issue.objectId && graph.getEntity(issue.objectId);
    const edge = issue.objectId && graph.getRelationship(issue.objectId);
    const item = entity || (edge && graph.getEntity(edge.sourceRef));
    const label = businessText(
      issue.message,
      graph,
      issue.path.includes('.attributes')
        ? '请补齐字段定义、业务时标或数据来源。'
        : '请核对业务对象的归属、角色和引用。',
    );
    add({
      id: `validation-${position}`,
      label: `${item ? `「${item.label}」` : '模型结构'} ${label}`,
      blocking: true,
      ...(item && { entityId: item.id }),
    });
  }

  for (const { id, summary, impact } of pendingAssumptionsOf(graph.document)) {
    add({
      id: `assumption-${id}`,
      assumptionId: id,
      label: summary,
      detail: impact,
      category: 'assumption',
      blocking: true,
    });
  }
  const network = analysis?.preview.network;
  const routes = new Map(network?.nodes.map((node) => [node.id, node]));
  const cutEdges =
    network?.prunedEdges.filter(({ brokenByOverlay }) => brokenByOverlay) ?? [];
  for (const edge of cutEdges) {
    const source = routes.get(edge.sourceId);
    const target = routes.get(edge.targetId);
    const cut = source?.pruned ? source : target;
    if (!cut?.path) continue;
    const restore = new Set([cut.id]);
    for (const id of restore) {
      for (const upstream of network?.prunedEdges ?? []) {
        if (upstream.targetId === id && routes.get(upstream.sourceId)?.pruned)
          restore.add(upstream.sourceId);
      }
    }
    add({
      id: edge.id,
      label: `路由「${cut.path}」被裁剪，导致下游流程「${edge.affordance?.title ?? target?.label ?? edge.rel}」断链。`,
      entityId: (cut === source ? target : source)?.entityRef ?? cut.entityRef,
      routeIds: [...restore],
      blocking: true,
    });
  }

  for (const issue of [...(analysis?.issues ?? []), ...sensorIssues]) {
    if (
      issue.code === 'ASSUMPTION_UNRESOLVED' ||
      (issue.severity === 'info' && !issue.negativeCoverage) ||
      (cutEdges.length && issue.code === 'API_OVERLAY_BROKEN_CHAIN') ||
      (validation.issues.length &&
        ['FM_INVALID', 'FM_INCONSISTENT'].includes(issue.code)) ||
      (analysis?.storyReadiness?.length &&
        issue.code === 'STORY_ACCEPTANCE_FRONTIER')
    )
      continue;
    const subject = issue.targetNodeId?.split('#')[0];
    const rule = subject ? graph.getRule(subject) : undefined;
    const entityId = rule
      ? (rule.target?.entityRef ?? rule.trigger?.subjectRef ?? rule.contextRef)
      : subject;
    const entity = entityId ? graph.getEntity(entityId) : undefined;
    const cel = issue.code.startsWith('cel.');
    const label = cel
      ? `业务规则「${rule?.label ?? '待核对规则'}」表达式有误。${issue.code === 'cel.unknownAttribute' || issue.code === 'cel.undeclaredIdentifier' ? '请核对字段是否已改名或删除。' : '请核对规则公式。'}`
      : businessText(
          issue.title ?? issue.message,
          graph,
          `${entity ? `「${entity.label}」` : '模型'} ${issue.severity === 'block' ? '有一项交付检查需处理。' : '有一项建议待复核。'}`,
        );
    add({
      id: issue.issueId,
      sensor: issue,
      label,
      blocking: issue.severity === 'block',
      entityId: entity?.id,
      ...(cel && { ruleId: rule?.id, repair: 'rule', category: 'rule' }),
      ...(issue.negativeCoverage && {
        repair: 'rule',
        ruleId: issue.negativeCoverage.ruleRef,
        prompt: `为「${entity?.label ?? '当前业务凭证'}」补规则反例，复用真实的正向故事步骤，并核对触发条件和拒收结果。`,
      }),
    });
  }

  const storyLabel = (id: string) =>
    graph.document.stories.find((story) => story.id === id)?.title ??
    graph.document.journeys.find((journey) => journey.id === id)?.title ??
    '业务流程';
  const gaps = {
    missing_as_of: '缺少演练时间。',
    missing_required_input: '示例单据缺少必填值。',
    missing_required_observation: '示例单据缺少必填的模拟服务输出。',
    invalid_example_attribute: '示例单据包含无效的字段值。',
    missing_causal_dependency: '缺少作为业务依据的前置单据。',
    unbound_route: '找不到支持这一步的交付接口。',
    invalid_model_dependency: '本步使用的业务对象或关系需要修正。',
    unresolvable_derivation: '无法从前置单据算出本步的业务数据。',
    rule_failure: '示例未通过业务规则校验。',
  } as const;
  for (const flow of analysis?.storyReadiness ?? []) {
    if (flow.template) continue;
    const bound = analysis?.storyFlows.find(
      ({ storyId }) => storyId === flow.storyId,
    );
    for (const { ownGaps, stepKey } of flow.steps)
      for (const gap of ownGaps) {
        const ownerId =
          bound?.steps.find(({ ref }) => ref === stepKey)?.storyId ??
          flow.storyId;
        const field = graph
          .getEntity(gap.entityId)
          ?.attributes?.find(({ name }) => name === gap.fieldName);
        const rule = gap.ruleFailure && graph.getRule(gap.ruleFailure.ruleId);
        const values = gap.ruleFailure?.values;
        const reason = rule
          ? `规则「${rule.label}」校验失败。`
          : gaps[gap.kind];
        const format = (value: unknown) =>
          (field && formatBusinessQuantity(field, value, 'symbol')) ??
          JSON.stringify(value);
        const detail = values
          ? `示例断言 ${format(values.actual)}，按规则计算为 ${format(values.expected)}。`
          : gap.kind === 'rule_failure'
            ? gap.message
            : reason;
        add({
          id: `${flow.storyId}-${gap.stepSequence}-${gap.kind}-${gap.fieldName ?? ''}`,
          label: `「${storyLabel(flow.storyId)}」第 ${gap.stepSequence} 步${field ? `的「${field.label}」` : ''} ${reason}`,
          story: {
            flowId: flow.storyId,
            sequence: gap.stepSequence,
            stepId: gap.stepId,
            stepRef: stepKey,
            ownerId,
          },
          entityId: gap.entityId,
          detail: `${field ? `「${field.label}」 · ` : ''}${detail}`,
          gapKind: gap.kind,
          category:
            gap.kind === 'rule_failure'
              ? 'rule'
              : gap.category === 'example'
                ? 'example'
                : undefined,
          ruleId: gap.ruleFailure?.ruleId,
          blocking: true,
          repair:
            gap.category === 'example'
              ? 'example'
              : gap.kind === 'rule_failure' && rule
                ? 'rule'
                : undefined,
        });
      }
  }
  for (const [key, label, status] of [
    ['openapi', '契约产物', sync],
    ['bruno', '验收产物', acceptance],
  ] as const) {
    if (status?.kind !== 'blocked' && status?.kind !== 'failed') continue;
    add({
      id: `sync-${key}`,
      label: `${label}${status.kind === 'failed' ? '校验失败' : '同步受阻'}`,
      detail: status.error,
      blocking: true,
      repair: 'retry',
    });
  }
  for (const issue of inspectModelHealth(graph).issues) {
    add({
      id: issue.id,
      label: businessText(issue.message, graph, issue.title),
      entityId: issue.targetNodeId,
      blocking: false,
      repair: issue.inquiry?.kind === 'story' ? 'simulate' : 'inquiry',
      prompt: `请用 scan_model_health 复核体检发现项 ${issue.id}。${issue.question}`,
    });
  }
  return [...findings.values()];
}

export function repairIntent(
  findings: readonly HealthFinding[],
  bulk = false,
): CanvasAiIntent | undefined {
  const first = findings[0];
  if (!first) return;
  const targets = findings.map((item) =>
    [
      item.label,
      item.detail,
      item.prompt,
      item.routeIds?.length && `路由 ${item.routeIds.join('、')}`,
      item.ruleId && `规则 ID ${item.ruleId}`,
      item.story &&
        `定位 ${item.story.ownerId ?? item.story.flowId}#${item.story.stepId}`,
    ]
      .filter(Boolean)
      .join('。'),
  );
  const prompt =
    !bulk && first.repair === 'example'
      ? '核对所选步骤对应的业务凭证、路由和因果引用，补齐模拟演练单据，保留已确认口径。'
      : !bulk && first.repair === 'rule'
        ? '请核对规则定义、依据和样例断言，区分业务事实录入与规则定义有误。说明差异并提出修订草稿供我确认。'
        : !bulk && first.repair === 'inquiry'
          ? '先复核当前模型，再用业务问题请我澄清。'
          : '请复核并修复以下交付阻断。业务事实不足时登记待确认口径，修复后运行 run_sensors。';
  return {
    focus:
      !bulk && first.entityId
        ? { kind: 'entities', nodeIds: [first.entityId] }
        : { kind: 'canvas' },
    prompt: `${prompt}\n${targets.map((target) => `- ${target}`).join('\n')}`,
    ...(!bulk && first.repair === 'inquiry'
      ? { readOnly: true }
      : { sketch: false }),
  };
}
