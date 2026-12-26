import { describe, expect, it } from 'vitest';
import type {
  ImplementationCase,
  ImplementationOperation,
  ImplementationPlan,
  ImplementationSlice,
  Interaction,
} from '@evidence/acceptance-compiler/implementation';
import { digestOf } from '@evidence/model-core';
import { compactCanonicalJson } from '@evidence/schema';
import { renderInteractionDelivery } from './interactionDelivery.js';

const source = {
  kind: 'workspace' as const,
  modelId: 'procurement',
  modelDigest: digestOf('procurement'),
  policyDigest: digestOf('policy'),
};
const sliceKey = `cap-write-sign-${'a'.repeat(64)}`;
const interactionId = `interaction-${'b'.repeat(64)}`;
const taskId = `implementation-task-${'c'.repeat(64)}`;
const approvalTaskId = `implementation-task-${'d'.repeat(64)}`;
const direct = { flowId: 'direct-order', occurrenceId: 'direct-order#sign' };
const quoted = {
  flowId: 'order-from-quotation',
  occurrenceId: 'order-from-quotation#sign',
};
const quotedPrerequisite = {
  flowId: quoted.flowId,
  occurrenceId: 'order-from-quotation#quote',
};
const directOperation = 'signDirectOrder';
const quotedOperation = 'signOrderFromQuotation';
const itemRead = 'readCommodityOrder';
const forbiddenField = 'total_amount_minor';
const approvalGap = '审批步骤缺少角色依据，尚未编译。';

function operation(
  operationId: string,
  method: 'GET' | 'POST',
  path: string,
): ImplementationOperation {
  return {
    routeId: operationId,
    operationId,
    method,
    path,
    itemPath: '/commodity-orders/{id}',
    pointer: `#/paths/${path.replaceAll('/', '~1')}/${method.toLowerCase()}`,
    operation: {},
    references: {},
    contextRef: 'purchase',
    entityRef: 'commodity-order',
    purpose: method === 'POST' ? 'sign' : 'read',
    allowedRoles: ['buyer'],
    activatedByStories: [],
    status: 'exercised',
    ...(method === 'POST' && { canonicalReadRouteId: itemRead }),
    contract: {
      fields: [],
      derived: [],
      stamped: [],
      serviceIds: [],
      serviceValues: [],
      outputFields: [],
      forbiddenFields: [{ name: forbiddenField, reason: 'derived' }],
      capabilities: [],
      ruleRefs: {
        guards: [],
        derivations: ['order-total'],
        invariants: [],
        completions: [],
        breaches: [],
      },
      contractRef: null,
      requestRef: null,
      confirmationRef: null,
      shape: 'collection',
      parameterEntityRefs: {},
      lineageRefs: [],
      causalPredecessors: [],
      exposure: 'external',
    },
  };
}

function orderCase(
  occurrence: typeof direct,
  route: ImplementationOperation,
  expected: number,
  navigation: ImplementationCase['step']['navigation'],
  inputs: ImplementationCase['step']['inputs'],
  dependencies: string[],
): ImplementationCase {
  const provenance = {
    kind: 'story' as const,
    storyId: occurrence.flowId,
    stepRef: 'sign',
  };
  return {
    ...occurrence,
    tier: 'happy',
    origin: 'authored',
    initialCredentials: [],
    dependsOn: [],
    seeds: [],
    calculations: [
      {
        field: forbiddenField,
        ruleRef: 'order-total',
        display: `总额 ${expected} 分`,
      },
    ],
    step: {
      occurrenceId: occurrence.occurrenceId,
      contextRef: 'purchase',
      navigation,
      dependencies,
      route: {
        id: route.routeId,
        method: route.method,
        path: route.path,
        itemPath: route.itemPath,
        operationId: route.operationId,
        parameterEntityRefs: {},
      },
      provenance,
      asOf: '2025-01-01T00:00:00Z',
      actingRoleRef: 'buyer',
      status: 201,
      requiredLinkRels: ['self'],
      inputs,
      assertions: { [`$.${forbiddenField}`]: expected },
      parameters: {},
      captures: {},
    },
    obligations: [
      {
        ...occurrence,
        operationId: route.operationId,
        obligationId: `http-${occurrence.flowId}-total`,
        requires: ['response.json.equal'],
        origin: {
          ...provenance,
          field: {
            entityRef: 'commodity-order',
            name: forbiddenField,
            reason: 'derived',
            valueType: 'integer',
            meaning: '人民币分',
          },
        },
        assertion: {
          kind: 'json-equal',
          target: `$.${forbiddenField}`,
          expected,
        },
      },
    ],
  };
}

function fixture() {
  const directRoute = operation(directOperation, 'POST', '/commodity-orders');
  const quotedRoute = operation(
    quotedOperation,
    'POST',
    '/inquiries/{inquiryId}/quotation/commodity-orders',
  );
  const directCase = orderCase(
    direct,
    directRoute,
    4500,
    { kind: 'entry', path: directRoute.path },
    { 'sku/~': 'cotton', quantity: 3, unit_price_minor: 1500 },
    [],
  );
  const quotedCase = orderCase(
    quoted,
    quotedRoute,
    15000,
    {
      kind: 'follow-hal',
      fromStepRef: 'order-from-quotation#discover',
      rel: 'ev:sign-commodity-order',
    },
    {
      'sku/~': 'cotton',
      quantity: 12,
      unit_price_minor: 1250,
    },
    [quotedPrerequisite.occurrenceId],
  );
  const interaction: Interaction = {
    interactionId,
    action: 'sign',
    roleRefs: ['buyer'],
    intent: '签订采购合同',
    prerequisites: [],
    operationRefs: [directOperation, quotedOperation],
    occurrences: [direct, quoted],
    inputs: [
      {
        fieldRef: 'sku/~',
        source: 'user',
        valueType: 'string',
        required: true,
        writable: true,
      },
      {
        fieldRef: 'quantity',
        source: 'user',
        valueType: 'integer',
        unit: '件',
        precision: 0,
        required: true,
        writable: true,
      },
      {
        fieldRef: 'unit_price_minor',
        source: 'user',
        valueType: 'integer',
        unit: '分',
        required: true,
        writable: true,
      },
      {
        fieldRef: forbiddenField,
        source: 'service',
        valueType: 'integer',
        required: false,
        writable: false,
        forbiddenReason: '由服务端核算',
      },
      {
        fieldRef: 'missing-in-scenario',
        source: 'context',
        valueType: 'string',
        required: false,
        writable: true,
      },
    ],
    outcomes: [
      {
        kind: 'accepted',
        factRef: '订单已签约',
        source: 'service',
        detailRefs: [itemRead],
      },
    ],
    failures: [
      {
        kind: 'field',
        failureRef: 'forbidden-total',
        pointer: `/${forbiddenField}`,
        reason: '禁止提交计算结果',
        recoveryRefs: ['删除禁填值'],
        stop: false,
      },
      {
        kind: 'authorization',
        failureRef: 'missing-role',
        reason: '缺少签约资格',
        recoveryRefs: [],
        stop: true,
      },
    ],
    sources: [
      { kind: 'story', ref: direct.flowId, pointer: '#/steps/0' },
      { kind: 'story', ref: quoted.flowId },
    ],
  };
  const interactionRef = {
    interactionId,
    sliceKey,
    occurrences: interaction.occurrences,
  };
  const implementationPlan: ImplementationPlan = {
    kind: 'ImplementationPlan',
    source,
    data: {
      sliceKeys: [sliceKey],
      interactions: [interactionRef],
      tasks: [
        {
          taskId,
          sliceKey,
          responsibility: 'client',
          objective: '实现采购签约',
          operationRefs: interaction.operationRefs,
          interactionRefs: [interactionId],
          occurrences: [direct, quoted],
          requires: [],
          resources: [],
          scenarioPrerequisites: [
            { occurrence: quoted, requires: [quotedPrerequisite] },
          ],
          completionCriteria: interaction.operationRefs,
          obligationRefs: [],
          gaps: [],
          sources: interaction.sources,
        },
        {
          taskId: approvalTaskId,
          sliceKey,
          responsibility: 'service',
          objective: '完成审批',
          operationRefs: [],
          interactionRefs: [],
          occurrences: [],
          requires: [],
          resources: [],
          scenarioPrerequisites: [],
          completionCriteria: [],
          obligationRefs: [],
          gaps: [
            {
              kind: 'uncompiled',
              message: approvalGap,
              refs: ['purchase-approval#approve'],
            },
          ],
          sources: [],
        },
      ],
      batches: [
        {
          batchId: '采购签约',
          sliceKeys: [sliceKey],
          taskIds: [taskId, approvalTaskId],
        },
      ],
      gaps: [
        {
          kind: 'uncompiled',
          message: approvalGap,
          refs: ['purchase-approval#approve'],
        },
      ],
      sources: [],
    },
  };
  return {
    source,
    implementationPlan,
    slices: [
      {
        source: { modelId: source.modelId },
        data: {
          sliceKey,
          summary: '采购签约能力',
          interactions: [interaction],
          operations: [directRoute, quotedRoute],
          supportingReads: [
            operation(itemRead, 'GET', '/commodity-orders/{id}'),
          ],
          cases: [directCase, quotedCase],
          requestLifecycles:
            [] as ImplementationSlice['data']['requestLifecycles'],
        },
      },
    ],
  };
}

function linkedSection(
  tasks: string,
  interactions: string,
  occurrence: typeof direct,
) {
  const label = `\`${occurrence.occurrenceId}\``;
  const anchor = tasks
    .match(/\(interactions\.md#([^)]+)\)/g)
    ?.find((match) => tasks.includes(`[${label}]${match}`))
    ?.slice('(interactions.md#'.length, -1);
  expect(anchor).toBeTruthy();
  const start = interactions.indexOf(`<a id="${anchor}"></a>\n\n#### ${label}`);
  expect(start).toBeGreaterThanOrEqual(0);
  return interactions.slice(start).split(/\n(?=<a id=|## )/, 1)[0]!;
}

describe('interaction delivery', () => {
  it('links both authored entry points to one offline card and preserves their distinct facts', () => {
    const context = fixture();
    const { tasks, interactions } = renderInteractionDelivery(context);
    const directSection = linkedSection(tasks, interactions, direct);
    const quotedSection = linkedSection(tasks, interactions, quoted);
    expect(tasks).toContain(`slices/${sliceKey}.json`);
    expect(tasks).toContain('### 前端对接');
    expect(tasks).toContain('**完成判据**');
    expect(tasks).toContain('`POST /commodity-orders`');
    expect(interactions).toContain(`(tasks.md#${taskId})`);
    expect(directSection).toContain(`\`${directOperation}\``);
    expect(directSection).toContain('4500');
    expect(directSection).not.toContain(quotedPrerequisite.occurrenceId);
    expect(quotedSection).toContain(`\`${quotedOperation}\``);
    expect(quotedSection).toContain(quotedPrerequisite.occurrenceId);
    expect(quotedSection).toContain('ev:sign-commodity-order');
    expect(quotedSection).toContain('15000');
    expect(quotedSection).toContain(
      '**可读取的响应事实** `$.total_amount_minor` = `15000`',
    );
    expect(interactions).not.toMatch(/界面|展示要求|客户端验收/);
    expect(interactions).toContain('由服务端核算');
    expect(interactions).toContain('缺少签约资格 · 停止当前操作');
    expect(interactions).toContain(approvalGap);
    expect(tasks).toContain(approvalGap);
  });

  it('rebuilds the same Markdown from canonical JSON with reordered request and response fields', () => {
    const context = fixture();
    const { step, obligations } = context.slices[0]!.data.cases[0]!;
    step.parameters = { z: 'last', a: 'first' };
    step.inputs = { z: { z: 1, a: 2 }, a: 'first' };
    obligations[0]!.assertion.expected = { z: 2, a: 1 };
    const serialized = compactCanonicalJson(context);
    const publication = JSON.parse(serialized);
    expect(renderInteractionDelivery(publication)).toEqual(
      renderInteractionDelivery(context),
    );
    expect(compactCanonicalJson(context)).toEqual(serialized);
  });

  it('keeps HTTP references in JSON and renders linked verification criteria', () => {
    const context = fixture();
    const { data } = context.implementationPlan;
    const ids = context.slices[0]!.data.cases.map(
      ({ obligations }) => obligations[0]!.obligationId,
    );
    const verify = {
      ...data.tasks[0]!,
      taskId: `implementation-task-${'f'.repeat(64)}`,
      responsibility: 'verification' as const,
      objective: '验收采购签约',
      requires: [approvalTaskId],
      completionCriteria: ids,
      obligationRefs: ids.map((obligationId) => ({
        kind: 'acceptance' as const,
        obligationId,
      })),
    };
    data.tasks.push(verify);
    data.batches[0]!.taskIds.push(verify.taskId);
    const { tasks, interactions } = renderInteractionDelivery(context);
    expect(tasks).toContain(`[完成审批](#${approvalTaskId})`);
    expect(tasks).toContain(
      '[2 项 HTTP 断言](../../acceptance/evidence-acceptance.json)',
    );
    for (const id of ids) expect(tasks + interactions).not.toContain(id);
  });

  it('retains distinct interaction identities for the two operations on one card', () => {
    const context = fixture();
    const quoteInteractionId = `interaction-${'e'.repeat(64)}`;
    const [slice] = context.slices;
    const [directInteraction] = slice!.data.interactions;
    directInteraction!.occurrences = [direct];
    directInteraction!.operationRefs = [directOperation];
    slice!.data.interactions.push({
      ...directInteraction!,
      interactionId: quoteInteractionId,
      occurrences: [quoted],
      operationRefs: [quotedOperation],
      prerequisites: [quotedPrerequisite.occurrenceId],
    });
    context.implementationPlan.data.tasks[0]!.interactionRefs.push(
      quoteInteractionId,
    );
    const refs = context.implementationPlan.data.interactions;
    refs[0]!.occurrences = [direct];
    refs.push({
      interactionId: quoteInteractionId,
      sliceKey,
      occurrences: [quoted],
    });
    const { tasks, interactions } = renderInteractionDelivery(context);
    expect(linkedSection(tasks, interactions, direct)).toContain(
      directOperation,
    );
    expect(linkedSection(tasks, interactions, quoted)).toContain(
      quotedOperation,
    );
    expect(tasks).toContain(
      `(interactions.md#${sliceKey}--${quoteInteractionId}--`,
    );
  });

  it('preserves uncompiled steps without claiming empty coverage passed', () => {
    const context = fixture();
    const plan = context.implementationPlan.data;
    plan.tasks.shift();
    plan.batches[0]!.taskIds.shift();
    plan.interactions = [];
    context.slices[0]!.data.interactions = [];
    const { tasks, interactions } = renderInteractionDelivery(context);
    expect(tasks).toContain(approvalGap);
    expect(interactions).toContain(approvalGap);
    expect(tasks).not.toContain('全部通过');
  });

  it('shows the pending async response, named results and stopping conditions in that instance', () => {
    const context = fixture();
    const slice = context.slices[0]!.data;
    const step = slice.cases[0]!.step;
    step.status = 202;
    step.asyncPoll = {
      maxAttempts: 20,
      intervalMs: 100,
      requiredLinkRels: ['ev:result'],
      results: [
        {
          name: 'order-receipt',
          afterStepRef: 'read-receipt',
          parameters: {},
          readerRoleRef: 'buyer',
        },
      ],
    };
    slice.operations[0]!.contract.requestRef = 'order-request';
    slice.requestLifecycles.push({
      requestRef: 'order-request',
      stateField: 'requestState',
      initialState: 'open',
      terminalStates: ['completed', 'breached'],
      transitions: [],
    });
    const { tasks, interactions } = renderInteractionDelivery(context);
    const pending = linkedSection(tasks, interactions, direct);
    expect(pending).toContain('**响应状态** `202`');
    expect(pending).toContain('`open` · `completed` · `breached`');
    expect(pending).toContain('最多读取 20 次 · `ev:result`');
    expect(pending).toContain('`order-receipt` · `read-receipt` · `buyer`');
    expect(pending).toContain('间隔 100 毫秒');
    expect(linkedSection(tasks, interactions, quoted)).not.toContain(
      '`order-receipt`',
    );
  });

  it('identifies missing, foreign and incorrectly referenced inputs before producing links', () => {
    const context = fixture();
    const [card] = context.slices;
    expect(() => renderInteractionDelivery({ ...context, slices: [] })).toThrow(
      `slices/${sliceKey}.json`,
    );
    expect(() =>
      renderInteractionDelivery({
        ...context,
        source: { ...source, modelDigest: digestOf('other') },
      }),
    ).toThrow('plan.json');
    card!.source.modelId = 'other';
    expect(() => renderInteractionDelivery(context)).toThrow(
      `slices/${sliceKey}.json`,
    );
    card!.source.modelId = source.modelId;
    card!.data.cases[0]!.origin = 'derived';
    expect(() => renderInteractionDelivery(context)).toThrow(
      direct.occurrenceId,
    );
  });
});
