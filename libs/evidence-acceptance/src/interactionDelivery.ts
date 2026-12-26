import {
  implementationOccurrenceKey as occurrenceKey,
  type ImplementationCase,
  type ImplementationOccurrence,
  type ImplementationPlan,
  type ImplementationSlice,
  type ImplementationTask,
  type Interaction,
} from '@evidence/acceptance-compiler/implementation';
import { digestOf } from '@evidence/model-core';
import {
  compactCanonicalJson,
  compareText,
  equalJsonData,
  type ContractSource,
} from '@evidence/schema';

type Slice = Pick<
  ImplementationSlice['data'],
  | 'sliceKey'
  | 'summary'
  | 'operations'
  | 'supportingReads'
  | 'cases'
  | 'requestLifecycles'
  | 'interactions'
>;

interface Delivery {
  readonly source: ContractSource;
  readonly slices: readonly {
    readonly source: Pick<ImplementationSlice['source'], 'modelId'>;
    readonly data: Slice;
  }[];
  readonly implementationPlan: ImplementationPlan;
}

const responsibilityLabels = {
  client: '前端对接',
  service: '服务端',
  verification: 'HTTP 验收',
} as const;
const responsibilityOrder = ['client', 'service', 'verification'] as const;
const acceptance = '../../acceptance/evidence-acceptance.json';
const interactionAnchor = (sliceKey: string, interactionId: string) =>
  `${sliceKey}--${interactionId}`;
const occurrenceAnchor = (
  anchor: string,
  occurrence: ImplementationOccurrence,
) =>
  `${anchor}--${digestOf(occurrenceKey(occurrence)).slice('sha256:'.length)}`;

function failure(message: string): never {
  throw new Error(`INTERACTION_DELIVERY: ${message}`);
}

function uniqueIndex<T>(items: readonly T[], keyOf: (item: T) => string) {
  const map = new Map<string, T>();
  for (const item of items) {
    const key = keyOf(item);
    if (map.has(key)) failure(`duplicate reference ${key}`);
    map.set(key, item);
  }
  return map;
}

/** Project only the published plan and cards, in plan order, for export and offline use. */
export function renderInteractionDelivery({
  source,
  slices,
  implementationPlan,
}: Delivery): {
  tasks: string;
  interactions: string;
} {
  if (!equalJsonData(implementationPlan.source, source))
    failure('plan.json belongs to a different source');
  const plan = implementationPlan.data;
  const cards = uniqueIndex(slices, ({ data }) => data.sliceKey);
  const interactions = uniqueIndex(
    plan.interactions,
    ({ interactionId }) => interactionId,
  );
  const tasks = uniqueIndex(plan.tasks, ({ taskId }) => taskId);
  const related = new Map<string, ImplementationTask[]>();
  for (const task of tasks.values()) {
    for (const ref of task.interactionRefs) {
      if (interactions.get(ref)?.sliceKey !== task.sliceKey)
        failure(
          `plan.json task ${task.taskId} refers to an unknown interaction ${ref}`,
        );
      const group = related.get(ref);
      if (group) group.push(task);
      else related.set(ref, [task]);
    }
  }
  const lines = [
    '# 业务调用说明',
    '',
    `[研发任务](tasks.md) · [实现计划](plan.json) · [HTTP 验收计划](${acceptance})`,
    '',
  ];
  let renderedInteractions = 0;
  for (const key of plan.sliceKeys) {
    const card = cards.get(key);
    const file = `slices/${key}.json`;
    if (!card) failure(`missing ${file}`);
    if (card.source.modelId !== source.modelId)
      failure(`${file} belongs to a different model`);
    const slice = card.data;
    if (!slice.interactions.length) continue;
    const cases = uniqueIndex<ImplementationCase>(slice.cases, occurrenceKey);
    const rejections = new Map<string, Set<string>>();
    for (const { negativeOf, step } of slice.cases) {
      if (!negativeOf || step.status < 400) continue;
      const key = occurrenceKey(negativeOf);
      const reasons = rejections.get(key) ?? new Set<string>();
      const reason = step.assertions['$.code'];
      const pointer = step.assertions['$.errors[0].pointer'];
      reasons.add(
        [
          code(`HTTP ${step.status}`),
          ...(typeof reason === 'string' ? [code(reason)] : []),
          ...(typeof pointer === 'string' ? [code(pointer)] : []),
        ].join(' '),
      );
      rejections.set(key, reasons);
    }
    lines.push(
      `<a id="${key}"></a>`,
      '',
      `## [${text(slice.summary)}](${file})`,
      '',
    );
    for (const interaction of slice.interactions) {
      const { interactionId, occurrences } = interaction;
      renderedInteractions++;
      const ref = interactions.get(interactionId);
      if (ref?.sliceKey !== key || !equalJsonData(ref.occurrences, occurrences))
        failure(`${file} interaction ${interactionId} differs from plan.json`);
      const anchor = interactionAnchor(key, interactionId);
      renderInteraction(
        lines,
        anchor,
        interaction,
        related.get(interactionId) ?? [],
      );
      for (const occurrence of occurrences) {
        const key = occurrenceKey(occurrence);
        const item = cases.get(key);
        if (!item || item.origin !== 'authored')
          failure(`${file} has no authored occurrence ${key}`);
        lines.push(
          `<a id="${occurrenceAnchor(anchor, occurrence)}"></a>`,
          '',
          `#### ${occurrenceText(occurrence)}`,
          '',
        );
        renderOccurrence(lines, slice, item);
        const reasons = rejections.get(key);
        if (reasons) details(lines, '拒绝条件', [...reasons]);
        lines.push('');
      }
    }
  }
  if (cards.size !== plan.sliceKeys.length)
    failure('slice inventory differs from plan.json');
  if (renderedInteractions !== interactions.size)
    failure('interaction inventory differs from plan.json');
  if (!interactions.size) lines.push('本次计划没有业务调用实例。', '');
  renderGaps(lines, plan.gaps);
  return {
    tasks: renderTasks(plan, cards, tasks, interactions),
    interactions: `${lines.join('\n').trimEnd()}\n`,
  };
}

const text = (value: string) =>
  value
    .replace(/[\r\n]+/g, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/[\\`*_[\]|~]/g, '\\$&');

function code(value: string): string {
  const content = value.replace(/\r/g, '\\r').replace(/\n/g, '\\n') || '""';
  let fence = '`';
  for (const run of content.matchAll(/`+/g))
    if (run[0].length >= fence.length) fence = '`'.repeat(run[0].length + 1);
  return content.startsWith('`') || content.endsWith('`')
    ? `${fence} ${content} ${fence}`
    : `${fence}${content}${fence}`;
}

const occurrenceText = ({ flowId, occurrenceId }: ImplementationOccurrence) =>
  occurrenceId.startsWith(`${flowId}#`)
    ? code(occurrenceId)
    : `${code(flowId)} / ${code(occurrenceId)}`;

function details(lines: string[], label: string, entries: readonly string[]) {
  if (entries.length) lines.push(`- **${label}** ${entries.join(' · ')}`);
}

function renderGaps(lines: string[], gaps: ImplementationPlan['data']['gaps']) {
  if (gaps.length)
    lines.push(
      '## 计划缺口',
      '',
      ...gaps.map(({ message }) => `- ${text(message)}`),
      '',
    );
}

function renderTasks(
  plan: ImplementationPlan['data'],
  cards: ReadonlyMap<string, Delivery['slices'][number]>,
  tasks: ReadonlyMap<string, ImplementationTask>,
  interactions: ReadonlyMap<
    string,
    ImplementationPlan['data']['interactions'][number]
  >,
): string {
  const lines = [
    '# 研发任务',
    '',
    `[实现计划](plan.json) · [业务调用说明](interactions.md) · [HTTP 验收计划](${acceptance}) · [执行说明](../../acceptance/README.md)`,
    '',
  ];
  const taskById = (id: string) =>
    tasks.get(id) ?? failure(`plan.json refers to unknown task ${id}`);
  for (const [index, { taskIds }] of plan.batches.entries()) {
    const batch = Map.groupBy(
      taskIds.map(taskById),
      ({ responsibility }) => responsibility,
    );
    lines.push(`## 第 ${index + 1} 批`, '');
    for (const responsibility of responsibilityOrder) {
      const group = batch.get(responsibility);
      if (!group) continue;
      lines.push(`### ${responsibilityLabels[responsibility]}`, '');
      for (const task of group) {
        const { taskId, sliceKey } = task;
        const slice =
          cards.get(sliceKey)?.data ??
          failure(`missing slices/${sliceKey}.json`);
        lines.push(
          `<a id="${taskId}"></a>`,
          '',
          `#### [${text(task.objective)}](slices/${sliceKey}.json)`,
          '',
        );
        details(
          lines,
          '先完成',
          task.requires.map((id) => {
            const dependency = taskById(id);
            return `[${text(dependency.objective)}](#${id})`;
          }),
        );
        const operations = new Set(task.operationRefs);
        const routes = slice.operations
          .filter(({ operationId }) => operations.has(operationId))
          .map(({ method, path }) => code(`${method} ${path}`));
        details(lines, '调用入口', routes);
        if (responsibility === 'client') {
          const assigned = new Set(task.occurrences.map(occurrenceKey));
          const scenarios = task.interactionRefs.flatMap((id) => {
            const anchor = interactionAnchor(sliceKey, id);
            return interactions
              .get(id)!
              .occurrences.filter((occurrence) =>
                assigned.has(occurrenceKey(occurrence)),
              )
              .map(
                (occurrence) =>
                  `[${occurrenceText(occurrence)}](interactions.md#${occurrenceAnchor(anchor, occurrence)})`,
              );
          });
          details(lines, '业务场景', scenarios);
        } else if (task.interactionRefs.length) {
          details(lines, '业务场景', [
            `[${text(slice.summary)}](interactions.md#${sliceKey})`,
          ]);
        }
        const checks = new Set(
          task.obligationRefs.map((ref) => ref.obligationId),
        );
        const criteria = task.completionCriteria
          .filter((value) => !checks.has(value) && !operations.has(value))
          .map(text);
        if (task.completionCriteria.some((value) => operations.has(value)))
          criteria.unshift(
            responsibility === 'client'
              ? '按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。'
              : '按能力卡实现上述操作的请求、响应与拒绝条件。',
          );
        if (checks.size) {
          const link = `[${checks.size} 项 HTTP 断言](${acceptance})`;
          if (task.completionCriteria.some((value) => checks.has(value)))
            criteria.push(`${link}全部通过。`);
          else details(lines, '关联验收', [link]);
        }
        details(lines, '完成判据', criteria);
        details(
          lines,
          '缺口',
          task.gaps.map(({ message }) => text(message)),
        );
        lines.push('');
      }
    }
  }
  renderGaps(lines, plan.gaps);
  return `${lines.join('\n').trimEnd()}\n`;
}

function renderInteraction(
  lines: string[],
  anchor: string,
  interaction: Interaction,
  tasks: readonly ImplementationTask[],
) {
  lines.push(
    `<a id="${anchor}"></a>`,
    '',
    `### ${text(interaction.intent)}`,
    '',
  );
  details(lines, '角色', interaction.roleRefs.map(code));
  details(lines, '业务前置', interaction.prerequisites.map(code));
  details(
    lines,
    '关联任务',
    tasks.map(
      ({ taskId, responsibility }) =>
        `[${responsibilityLabels[responsibility]}](tasks.md#${taskId})`,
    ),
  );
  for (const input of interaction.inputs) {
    const requirement = !input.writable
      ? '禁填'
      : input.requiredWhen
        ? `满足 ${text(input.requiredWhen)} 时必填`
        : input.required
          ? '必填'
          : '选填';
    const properties = [
      code(input.fieldRef),
      code(input.source),
      code(input.valueType),
      requirement,
    ];
    if (input.unit !== undefined) properties.push(`单位 ${code(input.unit)}`);
    if (input.precision !== undefined)
      properties.push(`精度 ${input.precision}`);
    if (input.forbiddenReason !== undefined)
      properties.push(text(input.forbiddenReason));
    if (input.resourceRef !== undefined)
      properties.push(`候选资源 ${code(input.resourceRef)}`);
    details(lines, '输入责任', properties);
  }
  const outcomes = Map.groupBy(interaction.outcomes, ({ kind }) => kind);
  const labels = {
    accepted: '成功结果',
    rejected: '拒绝结果',
    pending: '待处理',
    terminal: '终态',
  };
  for (const [kind, facts] of outcomes) {
    details(
      lines,
      labels[kind],
      facts.map(({ factRef, waitFor }) =>
        waitFor ? `${code(factRef)}，等待 ${code(waitFor)}` : code(factRef),
      ),
    );
  }
  for (const issue of interaction.failures) {
    const facts = [text(issue.reason)];
    if (issue.kind === 'field') facts.push(`字段 ${code(issue.pointer)}`);
    if (issue.recoveryRefs.length)
      facts.push(`允许恢复动作 ${issue.recoveryRefs.map(code).join('、')}`);
    if (issue.stop) facts.push('停止当前操作');
    details(lines, '失败与恢复', facts);
  }
  lines.push('');
}

function renderOccurrence(
  lines: string[],
  slice: Slice,
  item: ImplementationCase,
) {
  const { step } = item;
  const operation = slice.operations.find(
    ({ routeId }) => routeId === step.route.id,
  );
  details(lines, '执行角色', [code(step.actingRoleRef)]);
  details(lines, '入口操作', [
    code(step.route.operationId),
    code(`${step.route.method} ${step.route.path}`),
  ]);
  const nav = step.navigation;
  if (nav.kind === 'follow-hal')
    details(lines, '入口资格', [
      `从 ${code(nav.fromStepRef)} 提供的当前关系 ${code(nav.rel)} 进入${nav.name ? `（${code(nav.name)}）` : ''}`,
    ]);
  else if (nav.kind === 'follow-location')
    details(lines, '前序资源', [code(nav.fromStepRef)]);
  details(lines, '场景前置', step.dependencies.map(code));
  details(
    lines,
    '资源绑定',
    Object.keys(step.parameters)
      .sort(compareText)
      .map((field) => `${code(field)} 来自 ${code(step.parameters[field]!)}`),
  );
  if (step.ifMatchFrom)
    details(lines, '实例版本', [
      `使用 ${code(step.ifMatchFrom)} 的${step.staleIfMatch ? '失效' : '当前'}版本`,
    ]);
  details(
    lines,
    '请求示例',
    Object.keys(step.inputs)
      .sort(compareText)
      .map(
        (field) =>
          `${code(field)} = ${code(compactCanonicalJson(step.inputs[field]))}`,
      ),
  );
  details(lines, '响应状态', [code(String(step.status))]);
  details(lines, '响应提供的关系', step.requiredLinkRels.map(code));
  details(
    lines,
    '响应中不可用的关系',
    (step.forbiddenLinkRels ?? []).map(code),
  );
  if (operation?.canonicalReadRouteId) {
    const read = slice.supportingReads.find(
      ({ routeId }) => routeId === operation.canonicalReadRouteId,
    );
    details(
      lines,
      '详情读取',
      read
        ? [code(`GET ${read.path}`)]
        : [code(operation.canonicalReadRouteId)],
    );
  }
  const lifecycle = slice.requestLifecycles.find(
    ({ requestRef }) => requestRef === operation?.contract.requestRef,
  );
  if (lifecycle) {
    details(lines, '初始及终止状态', [
      code(lifecycle.stateField),
      code(lifecycle.initialState),
      ...lifecycle.terminalStates.map(code),
    ]);
    details(
      lines,
      '状态变化',
      lifecycle.transitions.map(
        ({ from, to, event, ruleRef }) =>
          `${code(from)} → ${code(to)} · ${code(event)} · ${code(ruleRef)}`,
      ),
    );
  }
  if (step.asyncPoll) {
    details(lines, '异步等待', [
      `最多读取 ${step.asyncPoll.maxAttempts} 次`,
      ...step.asyncPoll.requiredLinkRels.map(code),
      `间隔 ${step.asyncPoll.intervalMs} 毫秒`,
    ]);
    details(
      lines,
      '结果读取',
      step.asyncPoll.results.map(
        ({ name, afterStepRef, readerRoleRef }) =>
          `${code(name)} · ${code(afterStepRef)} · ${code(readerRoleRef)}`,
      ),
    );
  }
  details(
    lines,
    '可读取的响应事实',
    item.obligations.flatMap(({ assertion }) =>
      assertion.kind === 'json-equal' && assertion.target !== undefined
        ? [
            `${code(assertion.target)} = ${code(compactCanonicalJson(assertion.expected))}`,
          ]
        : [],
    ),
  );
  details(
    lines,
    '服务端计算',
    item.calculations.map(
      ({ field, display, ruleRef }) =>
        `${code(field)} ${text(display)}（${code(ruleRef)}）`,
    ),
  );
}
