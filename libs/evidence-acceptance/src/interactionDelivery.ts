import type {
  ClientAcceptanceScene,
  ClientObligation,
  ImplementationCase,
  ImplementationOccurrence,
  ImplementationPlan,
  ImplementationSlice,
  ImplementationTask,
  Interaction,
  InteractionAcceptancePlan,
  InteractionSourceSummary,
} from '@evidence/acceptance-compiler';
import { digestOf } from '@evidence/model-core';
import {
  equalJsonData,
  escapeJsonPointerSegment,
  type ContractSource,
} from '@evidence/schema';
import {
  readClientBindingTemplate,
  type ClientBindingTemplate,
} from './clientBinding.js';

type Slice = Pick<
  ImplementationSlice['data'],
  | 'sliceKey'
  | 'summary'
  | 'operations'
  | 'supportingReads'
  | 'cases'
  | 'requestLifecycles'
> & { interactions: Interaction[] };

// The projection only needs the frozen parts of the compiler context.
interface ImplementationContext {
  source: ContractSource;
  slices: { data: Slice }[];
  implementationPlan: ImplementationPlan;
  interactionAcceptancePlan: InteractionAcceptancePlan;
}

type TemplateEntry = ClientBindingTemplate['data']['bindings'][number];

const responsibilityLabels = {
  client: '客户端',
  service: '服务端',
  verification: '验收',
} as const;
const responsibilityOrder = ['client', 'service', 'verification'] as const;

const occurrenceKey = ({ flowId, occurrenceId }: ImplementationOccurrence) =>
  JSON.stringify([flowId, occurrenceId]);
const bindingKey = (
  ref: { interactionId: string } & ImplementationOccurrence,
) => JSON.stringify([ref.interactionId, ref.flowId, ref.occurrenceId]);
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

interface DeliveryIndex {
  interactions: Map<
    string,
    {
      slice: Slice;
      interaction: Interaction;
      cases: Map<string, ImplementationCase>;
    }
  >;
  tasks: Map<string, ImplementationTask>;
  tasksByInteraction: Map<string, ImplementationTask[]>;
  obligations: Map<string, ClientObligation>;
}

function indexDelivery(context: ImplementationContext): DeliveryIndex {
  const { implementationPlan, interactionAcceptancePlan, source } = context;
  if (
    !equalJsonData(implementationPlan.source, source) ||
    !equalJsonData(interactionAcceptancePlan.source, source)
  )
    failure('plans belong to a different source');

  const interactions: DeliveryIndex['interactions'] = new Map();
  for (const { data: slice } of context.slices) {
    if (!slice.interactions.length) continue;
    const cases = uniqueIndex(slice.cases, occurrenceKey);
    for (const interaction of slice.interactions) {
      const { interactionId } = interaction;
      if (interactions.has(interactionId))
        failure(`duplicate interaction ${interactionId}`);
      interactions.set(interactionId, { slice, interaction, cases });
    }
  }

  const tasks = uniqueIndex(
    implementationPlan.data.tasks,
    ({ taskId }) => taskId,
  );
  const tasksByInteraction = new Map<string, ImplementationTask[]>();
  for (const task of tasks.values()) {
    for (const ref of task.interactionRefs) {
      if (interactions.get(ref)?.slice.sliceKey !== task.sliceKey)
        failure(`task ${task.taskId} refers to an unknown interaction ${ref}`);
      const related = tasksByInteraction.get(ref);
      if (related) related.push(task);
      else tasksByInteraction.set(ref, [task]);
    }
  }
  const obligations = uniqueIndex(
    interactionAcceptancePlan.data.clientObligations,
    ({ clientObligationId }) => clientObligationId,
  );
  return { interactions, tasks, tasksByInteraction, obligations };
}

function authoredScene(index: DeliveryIndex, scene: ClientAcceptanceScene) {
  const { interactionId, occurrence, sceneId } = scene;
  const entry = index.interactions.get(interactionId);
  const key = occurrenceKey(occurrence);
  const item = entry?.cases.get(key);
  if (!entry || !item)
    failure(`unknown occurrence ${key} for scene ${sceneId}`);
  if (item.origin !== 'authored') return;
  const { interaction } = entry;
  if (
    !interaction.occurrences.some((ref) => occurrenceKey(ref) === key) ||
    scene.roleRefs.some((role) => !interaction.roleRefs.includes(role))
  )
    failure(`interaction ${interactionId} does not cover scene ${sceneId}`);

  const clients = (index.tasksByInteraction.get(interactionId) ?? []).filter(
    (task) =>
      task.responsibility === 'client' &&
      task.occurrences.some((ref) => occurrenceKey(ref) === key),
  );
  if (clients.length !== 1)
    failure(`scene ${sceneId} requires one client task`);
  const task = clients[0]!;
  return { interaction, task };
}

function sceneObligation(
  index: DeliveryIndex,
  scene: ClientAcceptanceScene,
  id: string,
) {
  const obligation = index.obligations.get(id);
  if (
    !obligation ||
    obligation.interactionId !== scene.interactionId ||
    occurrenceKey(obligation.occurrence) !== occurrenceKey(scene.occurrence) ||
    !scene.roleRefs.includes(obligation.observer)
  )
    failure(`unknown client obligation ${id} for scene ${scene.sceneId}`);
  return obligation;
}

function observationPointer(obligation: ClientObligation): string | undefined {
  return obligation.observationKind === 'value' ||
    obligation.observationKind === 'visibility'
    ? obligation.target
    : undefined;
}

const fieldPointer = (fieldRef: string) =>
  `/${escapeJsonPointerSegment(fieldRef)}`;

export function renderInteractionDelivery(context: ImplementationContext): {
  tasks: string;
  interactions: string;
  template: ClientBindingTemplate;
} {
  const index = indexDelivery(context);
  const { interactionAcceptancePlan: plan } = context;
  const bindings: TemplateEntry[] = [];
  const scenes = new Map<string, ClientAcceptanceScene>();
  for (const scene of plan.data.scenes) {
    const authored = authoredScene(index, scene);
    if (!authored) continue;
    const { interaction, task } = authored;
    const ref = { interactionId: scene.interactionId, ...scene.occurrence };
    const key = bindingKey(ref);
    if (scenes.has(key)) failure(`duplicate binding identity ${key}`);
    scenes.set(key, scene);

    const writable = new Set(
      interaction.inputs
        .filter(({ writable }) => writable)
        .map(({ fieldRef }) => fieldRef),
    );
    const observations = new Set<string>();
    for (const id of scene.clientObligationRefs) {
      const pointer = observationPointer(sceneObligation(index, scene, id));
      if (pointer !== undefined) observations.add(pointer);
    }
    bindings.push({
      ...ref,
      implementationTaskRef: task.taskId,
      clientObligationIds: [...scene.clientObligationRefs],
      action: null,
      inputs: scene.inputs
        .filter(({ fieldRef }) => writable.has(fieldRef))
        .map(({ fieldRef }) => ({
          pointer: fieldPointer(fieldRef),
          locator: null,
        })),
      observations: [...observations].map((pointer) => ({
        pointer,
        locator: null,
        interpretation: null,
      })),
    });
  }

  const emptyReason = bindings.length ? undefined : noSceneReason(plan);
  return {
    tasks: renderTasks(context.implementationPlan, index),
    interactions: renderInteractions(context, index, scenes, emptyReason),
    template: {
      kind: 'ClientBindingTemplate',
      source: context.source,
      data: {
        specificationDigest: digestOf(plan),
        platform: null,
        build: null,
        ready: null,
        identity: null,
        bindings,
        ...(emptyReason !== undefined && { emptyReason }),
      },
    },
  };
}

function noSceneReason(plan: InteractionAcceptancePlan): string {
  return (
    plan.data.gaps.map(({ message }) => message).join('。') ||
    '没有可执行的已编写交互场景。'
  );
}

function requireReferences(
  actual: readonly string[],
  expected: Set<string>,
  kind: string,
  scene: ClientAcceptanceScene,
): void {
  for (const value of actual)
    if (!expected.delete(value))
      failure(
        `unknown or duplicate ${kind} ${value} in scene ${scene.sceneId}`,
      );
  if (expected.size)
    failure(
      `missing ${kind} ${expected.values().next().value} in scene ${scene.sceneId}`,
    );
}

/** Check the delivered template against the authored scenes and their source facts. */
export function validateInteractionDelivery(
  context: ImplementationContext,
  input: unknown,
): ClientBindingTemplate {
  const template = readClientBindingTemplate(input);
  const plan = context.interactionAcceptancePlan;
  if (
    !equalJsonData(template.source, context.source) ||
    template.data.specificationDigest !== digestOf(plan)
  )
    failure('template source or specification digest differs');

  const index = indexDelivery(context);
  const entries = uniqueIndex(template.data.bindings, bindingKey);
  let authoredCount = 0;
  for (const scene of plan.data.scenes) {
    const authored = authoredScene(index, scene);
    if (!authored) continue;
    authoredCount++;
    const key = bindingKey({
      interactionId: scene.interactionId,
      ...scene.occurrence,
    });
    const actual = entries.get(key);
    if (!actual) failure(`missing binding ${key}`);
    entries.delete(key);
    if (actual.implementationTaskRef !== authored.task.taskId)
      failure(`wrong implementation task for scene ${scene.sceneId}`);

    const obligationIds = new Set<string>();
    const observations = new Set<string>();
    for (const id of scene.clientObligationRefs) {
      const obligation = sceneObligation(index, scene, id);
      obligationIds.add(obligation.clientObligationId);
      if (
        obligation.target !== undefined &&
        (obligation.observationKind === 'value' ||
          obligation.observationKind === 'visibility')
      )
        observations.add(obligation.target);
    }
    requireReferences(
      actual.clientObligationIds,
      obligationIds,
      'client obligation',
      scene,
    );
    requireReferences(
      actual.observations.map(({ pointer }) => pointer),
      observations,
      'observation pointer',
      scene,
    );

    const inputs = new Set<string>();
    for (const { fieldRef, writable } of authored.interaction.inputs)
      if (writable && scene.inputs.some((input) => input.fieldRef === fieldRef))
        inputs.add(fieldPointer(fieldRef));
    requireReferences(
      actual.inputs.map(({ pointer }) => pointer),
      inputs,
      'input pointer',
      scene,
    );
  }
  if (entries.size)
    failure(`unexpected binding ${entries.keys().next().value}`);
  if (
    template.data.emptyReason !==
    (authoredCount ? undefined : noSceneReason(plan))
  )
    failure('template empty reason differs from the acceptance plan');
  return template;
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

const codes = (refs: readonly string[]) => refs.map(code).join('、');
const occurrenceText = ({ flowId, occurrenceId }: ImplementationOccurrence) =>
  `${code(flowId)} / ${code(occurrenceId)}`;
const sliceLink = (sliceKey: string) =>
  `[${code(sliceKey)}](slices/${sliceKey}.json)`;
const taskLink = (taskId: string, path = '') =>
  `[${code(taskId)}](${path}#${taskId})`;
const markdown = (lines: string[]) => `${lines.join('\n').trimEnd()}\n`;

function details(lines: string[], label: string, entries: readonly string[]) {
  if (entries.length) lines.push(`- **${label}** ${entries.join(' · ')}`);
}

function sourcesOf(sources: readonly InteractionSourceSummary[]) {
  return sources.map(
    ({ kind, ref, pointer }) =>
      `${code(kind)} ${code(ref)}${pointer === undefined ? '' : ` ${code(pointer)}`}`,
  );
}

function gapText(
  gap:
    | ImplementationPlan['data']['gaps'][number]
    | InteractionAcceptancePlan['data']['gaps'][number],
) {
  return `${code(gap.kind)} ${text(gap.message)}${gap.refs.length ? `（${codes(gap.refs)}）` : ''}`;
}

function renderTasks(plan: ImplementationPlan, index: DeliveryIndex): string {
  const lines = [
    '# 研发任务',
    '',
    '[实现计划](plan.json) · [交互说明](interactions.md) · [HTTP 验收](../../acceptance/evidence-acceptance.json) · [客户端验收](../../acceptance/interaction-acceptance.json)',
    '',
  ];
  for (const { batchId, taskIds } of plan.data.batches) {
    lines.push(`## ${text(batchId)}`, '');
    const batchTasks = taskIds.map((id) => {
      const task = index.tasks.get(id);
      if (!task) failure(`batch ${batchId} refers to unknown task ${id}`);
      return task;
    });
    for (const responsibility of responsibilityOrder) {
      const tasks = batchTasks.filter(
        (task) => task.responsibility === responsibility,
      );
      if (!tasks.length) continue;
      lines.push(`### ${responsibilityLabels[responsibility]}`, '');
      for (const task of tasks) {
        lines.push(
          `<a id="${task.taskId}"></a>`,
          '',
          `#### ${text(task.objective)}`,
          '',
        );
        details(lines, '任务与能力卡', [
          code(task.taskId),
          sliceLink(task.sliceKey),
        ]);
        details(lines, '操作', task.operationRefs.map(code));
        details(lines, '调用实例', task.occurrences.map(occurrenceText));
        const assigned = new Set(task.occurrences.map(occurrenceKey));
        details(
          lines,
          '交互',
          task.interactionRefs.flatMap((ref) => {
            const { interaction, cases } = index.interactions.get(ref)!;
            const anchor = interactionAnchor(task.sliceKey, ref);
            const links = interaction.occurrences.flatMap((occurrence) => {
              const key = occurrenceKey(occurrence);
              return assigned.has(key) && cases.get(key)?.origin === 'authored'
                ? [
                    `[${occurrenceText(occurrence)}](interactions.md#${occurrenceAnchor(anchor, occurrence)})`,
                  ]
                : [];
            });
            return links.length
              ? links
              : [`[${text(interaction.action)}](interactions.md#${anchor})`];
          }),
        );
        details(
          lines,
          '先完成的任务',
          task.requires.map((id) => taskLink(id)),
        );
        details(
          lines,
          '场景前置',
          task.scenarioPrerequisites.map(
            ({ occurrence, requires }) =>
              `${occurrenceText(occurrence)} 依赖 ${requires.map(occurrenceText).join('、')}`,
          ),
        );
        details(lines, '种子与资源', task.resources.map(code));
        details(lines, '完成判据', task.completionCriteria.map(text));
        details(
          lines,
          'HTTP 义务',
          task.obligationRefs.flatMap((ref) =>
            ref.kind === 'acceptance' ? [code(ref.obligationId)] : [],
          ),
        );
        details(
          lines,
          '客户端义务',
          task.obligationRefs.flatMap((ref) =>
            ref.kind === 'client' ? [code(ref.clientObligationId)] : [],
          ),
        );
        details(lines, '缺口', task.gaps.map(gapText));
        details(lines, '来源', sourcesOf(task.sources));
        lines.push('');
      }
    }
  }
  if (plan.data.gaps.length)
    lines.push(
      '## 计划缺口',
      '',
      ...plan.data.gaps.map((gap) => `- ${gapText(gap)}`),
      '',
    );
  return markdown(lines);
}

function renderInteractions(
  context: ImplementationContext,
  index: DeliveryIndex,
  scenes: ReadonlyMap<string, ClientAcceptanceScene>,
  emptyReason: string | undefined,
): string {
  const lines = [
    '# 客户端交互',
    '',
    '[研发任务](tasks.md) · [客户端验收](../../acceptance/interaction-acceptance.json) · [客户端绑定模板](../../acceptance/client-binding.example.json)',
    '',
  ];
  if (emptyReason !== undefined) lines.push(text(emptyReason), '');
  for (const { data: slice } of context.slices) {
    if (!slice.interactions.length) continue;
    lines.push(
      `<a id="${slice.sliceKey}"></a>`,
      '',
      `## ${text(slice.summary)}`,
      '',
      `能力卡 ${sliceLink(slice.sliceKey)}`,
      '',
    );
    for (const interaction of slice.interactions) {
      const { interactionId } = interaction;
      const anchor = interactionAnchor(slice.sliceKey, interactionId);
      const relatedTasks = index.tasksByInteraction.get(interactionId) ?? [];
      lines.push(
        `<a id="${anchor}"></a>`,
        '',
        `### ${text(interaction.action)}`,
        '',
        text(interaction.intent),
        '',
      );
      details(lines, '交互', [code(interactionId)]);
      details(lines, '角色', interaction.roleRefs.map(code));
      details(lines, '业务前置', interaction.prerequisites.map(code));
      details(
        lines,
        '关联任务',
        relatedTasks.map(({ taskId }) => taskLink(taskId, 'tasks.md')),
      );
      details(lines, '关联操作', interaction.operationRefs.map(code));
      details(lines, '来源', sourcesOf(interaction.sources));
      for (const task of relatedTasks)
        details(lines, '任务缺口', task.gaps.map(gapText));
      for (const input of interaction.inputs) {
        const ownership = input.writable ? '可写' : '禁填';
        const requirement = input.requiredWhen
          ? `满足 ${text(input.requiredWhen)} 时必填`
          : input.required
            ? '必填'
            : '选填';
        const properties = [
          code(input.source),
          code(input.valueType),
          ownership,
          requirement,
        ];
        if (input.unit !== undefined)
          properties.push(`单位 ${code(input.unit)}`);
        if (input.precision !== undefined)
          properties.push(`精度 ${input.precision}`);
        if (input.forbiddenReason !== undefined)
          properties.push(text(input.forbiddenReason));
        if (input.resourceRef !== undefined)
          properties.push(`候选资源 ${code(input.resourceRef)}`);
        details(lines, '输入责任', [
          `${code(input.fieldRef)} · ${properties.join(' · ')}`,
        ]);
      }
      for (const outcome of interaction.outcomes) {
        const facts = [code(outcome.kind), code(outcome.factRef)];
        if (outcome.source) facts.push(`来源 ${code(outcome.source)}`);
        if (outcome.detailRefs?.length)
          facts.push(`详情读取 ${codes(outcome.detailRefs)}`);
        if (outcome.waitFor) facts.push(`等待 ${code(outcome.waitFor)}`);
        details(lines, '结果', facts);
      }
      for (const issue of interaction.failures) {
        const facts = [
          code(issue.kind),
          code(issue.failureRef),
          text(issue.reason),
        ];
        if (issue.kind === 'field') facts.push(`字段 ${code(issue.pointer)}`);
        if (issue.recoveryRefs.length)
          facts.push(`允许恢复动作 ${codes(issue.recoveryRefs)}`);
        if (issue.stop) facts.push('停止当前操作');
        details(lines, '失败与恢复', facts);
      }
      for (const observation of interaction.observations) {
        const facts = [
          code(observation.observationRef),
          code(observation.observer),
          code(observation.trigger),
          code(observation.requirement),
          code(observation.factRef),
        ];
        if (observation.target !== undefined)
          facts.push(`观察位置 ${code(observation.target)}`);
        if (observation.expected !== undefined)
          facts.push(`预期 ${code(JSON.stringify(observation.expected))}`);
        details(lines, '已声明观察要求', [
          ...facts,
          ...sourcesOf(observation.sources),
        ]);
      }
      lines.push('');
      const cases = index.interactions.get(interactionId)!.cases;
      for (const occurrence of interaction.occurrences) {
        const item = cases.get(occurrenceKey(occurrence));
        if (item?.origin !== 'authored') continue;
        lines.push(
          `<a id="${occurrenceAnchor(anchor, occurrence)}"></a>`,
          '',
          `#### ${occurrenceText(occurrence)}`,
          '',
        );
        const scene = scenes.get(bindingKey({ interactionId, ...occurrence }));
        renderOccurrence(lines, slice, item, scene, index);
        lines.push('');
      }
    }
  }
  const gaps = [
    ...context.implementationPlan.data.gaps,
    ...context.interactionAcceptancePlan.data.gaps,
  ];
  if (gaps.length)
    lines.push(
      '## 待确认与未编译',
      '',
      ...gaps.map((gap) => `- ${gapText(gap)}`),
      '',
    );
  return markdown(lines);
}

function renderOccurrence(
  lines: string[],
  slice: Slice,
  item: ImplementationCase,
  scene: ClientAcceptanceScene | undefined,
  index: DeliveryIndex,
) {
  const { step } = item;
  const operation = slice.operations.find(
    ({ routeId }) => routeId === step.route.id,
  );
  details(lines, '故事步骤', [
    code(step.provenance.storyId),
    code(step.provenance.stepRef),
  ]);
  details(lines, '执行角色', [code(step.actingRoleRef)]);
  details(lines, '入口操作', [
    code(step.route.operationId),
    code(`${step.route.method} ${step.route.path}`),
    ...(operation ? [code(operation.pointer)] : []),
  ]);
  const nav = step.navigation;
  if (nav.kind === 'follow-hal')
    details(lines, '入口资格', [
      `从 ${code(nav.fromStepRef)} 提供的当前关系 ${code(nav.rel)} 进入${nav.name ? `（${code(nav.name)}）` : ''}`,
    ]);
  else if (nav.kind === 'follow-location')
    details(lines, '前序资源', [code(nav.fromStepRef)]);
  details(
    lines,
    '场景前置',
    [...new Set([...step.dependencies, ...(scene?.prerequisites ?? [])])].map(
      code,
    ),
  );
  details(
    lines,
    '资源绑定',
    Object.entries(step.parameters).map(
      ([field, ref]) => `${code(field)} 来自 ${code(ref)}`,
    ),
  );
  if (step.ifMatchFrom)
    details(lines, '实例版本', [
      `使用 ${code(step.ifMatchFrom)} 的${step.staleIfMatch ? '失效' : '当前'}版本`,
    ]);
  details(
    lines,
    '用例请求值',
    Object.entries(step.inputs).map(
      ([field, value]) => `${code(field)} = ${code(JSON.stringify(value))}`,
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
        ? [code(read.operationId), code(`GET ${read.path}`), code(read.pointer)]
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
    item.obligations.flatMap(({ assertion, origin }) =>
      assertion.kind === 'json-equal' && assertion.target !== undefined
        ? [
            `${code(assertion.target)} = ${code(JSON.stringify(assertion.expected))}${origin.field ? ` · ${code(origin.field.reason)}` : ''}`,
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
  details(
    lines,
    'HTTP 义务',
    item.obligations.map(({ obligationId }) => code(obligationId)),
  );
  if (!scene) {
    details(lines, '客户端验收', [
      '该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。',
    ]);
    return;
  }
  details(lines, '客户端验收场景', [
    code(scene.sceneId),
    ...sourcesOf(scene.sources),
  ]);
  const actions = scene.actions.map((action) => {
    switch (action.kind) {
      case 'provide':
        return `提供 ${code(action.fieldRef)}`;
      case 'invoke':
        return `执行 ${code(action.actionRef)}`;
      case 'read':
        return `读取 ${code(action.factRef)}`;
      case 'wait':
        return `等待 ${code(action.conditionRef)}`;
      case 'observe':
        return `观察 ${code(action.clientObligationRef)}`;
    }
  });
  details(lines, '验收步骤', [actions.join(' → ')]);
  details(lines, '停止条件', scene.terminationConditions.map(code));
  const observed = new Set<string>();
  for (const id of scene.clientObligationRefs) {
    const obligation = sceneObligation(index, scene, id);
    const pointer = observationPointer(obligation);
    if (pointer !== undefined) observed.add(pointer);
    const facts = [
      code(id),
      code(obligation.observer),
      code(obligation.timing),
      code(obligation.observationKind),
      code(obligation.factRef),
      code(obligation.evidence),
    ];
    if (obligation.target !== undefined)
      facts.push(`观察位置 ${code(obligation.target)}`);
    if (obligation.expected !== undefined)
      facts.push(`预期 ${code(JSON.stringify(obligation.expected))}`);
    if (obligation.sourceObligationRefs.length)
      facts.push(`来源 HTTP 义务 ${codes(obligation.sourceObligationRefs)}`);
    details(lines, '客户端义务', facts);
  }
  const undeclared = new Set<string>();
  for (const { origin, assertion } of item.obligations)
    if (
      assertion.kind === 'json-equal' &&
      origin.field &&
      !observed.has(fieldPointer(origin.field.name))
    )
      undeclared.add(origin.field.name);
  if (undeclared.size)
    details(lines, '待确认', [
      `${codes([...undeclared])} 的界面展示要求尚未声明。`,
    ]);
  else if (!observed.size)
    details(lines, '待确认', ['本场景未声明结果展示要求。']);
}
