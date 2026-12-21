import { describe, expect, it } from 'vitest';
import type {
  ClientAcceptanceScene,
  ClientObligation,
  ImplementationCase,
  ImplementationOperation,
  ImplementationPlan,
  ImplementationSlice,
  Interaction,
  InteractionAcceptancePlan,
} from '@evidence/acceptance-compiler';
import { digestOf } from '@evidence/model-core';
import type { ClientBindingTemplate } from './clientBinding.js';
import {
  renderInteractionDelivery,
  validateInteractionDelivery,
} from './interactionDelivery.js';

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
const displayPointer = `/${forbiddenField}`;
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

function obligation(
  occurrence: typeof direct,
  observationKind: ClientObligation['observationKind'],
  target: string,
  expected: ClientObligation['expected'],
): ClientObligation {
  return {
    interactionId,
    occurrence,
    clientObligationId: `client-obligation-${digestOf([occurrence, observationKind, target]).slice(7)}`,
    observer: 'buyer',
    observationRef: `${observationKind}-${target}`,
    observationKind,
    timing: 'after-action',
    factRef: target,
    target,
    expected,
    sourceObligationRefs: [`http-${occurrence.flowId}-total`],
    evidence: 'real-client',
    sources: [{ kind: 'story', ref: occurrence.flowId }],
  };
}

function scene(
  item: ImplementationCase,
  obligations: ClientObligation[],
): ClientAcceptanceScene {
  return {
    sceneId: `${item.flowId}-scene`,
    interactionId,
    occurrence: { flowId: item.flowId, occurrenceId: item.occurrenceId },
    roleRefs: ['buyer'],
    prerequisites: item.step.dependencies,
    inputs: Object.entries(item.step.inputs).map(([fieldRef, value]) => ({
      fieldRef,
      value,
      source: 'user',
    })),
    actions: [
      { kind: 'invoke', actionRef: 'sign' },
      ...obligations.map(({ clientObligationId: clientObligationRef }) => ({
        kind: 'observe' as const,
        clientObligationRef,
      })),
    ],
    clientObligationRefs: obligations.map(
      ({ clientObligationId }) => clientObligationId,
    ),
    terminationConditions: ['订单签约完成'],
    sources: [{ kind: 'story', ref: item.flowId }],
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
      [forbiddenField]: null,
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
        required: true,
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
        pointer: displayPointer,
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
    observations: [
      {
        observationRef: 'show-total',
        observer: 'buyer',
        trigger: 'after-action',
        requirement: 'visible',
        factRef: 'order-total',
        target: displayPointer,
        expected: 4500,
        sources: [{ kind: 'story', ref: direct.flowId }],
      },
    ],
    sources: [
      { kind: 'story', ref: direct.flowId, pointer: '#/steps/0' },
      { kind: 'story', ref: quoted.flowId },
    ],
  };
  const directObligations = [
    obligation(direct, 'value', displayPointer, 4500),
    obligation(direct, 'visibility', displayPointer, true),
    obligation(direct, 'visibility', '/receipt', true),
  ];
  const quotedObligations = [
    obligation(quoted, 'request', displayPointer, false),
    obligation(quoted, 'availability', '/sign', true),
  ];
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
          completionCriteria: ['完成两种入口的签约'],
          obligationRefs: [...directObligations, ...quotedObligations].map(
            ({ clientObligationId }) => ({
              kind: 'client',
              clientObligationId,
            }),
          ),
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
  const interactionAcceptancePlan: InteractionAcceptancePlan = {
    kind: 'InteractionAcceptancePlan',
    source,
    data: {
      interactions: [interactionRef],
      scenes: [
        scene(directCase, directObligations),
        scene(quotedCase, quotedObligations),
      ],
      clientObligations: [...directObligations, ...quotedObligations],
      obligationIds: [
        directCase.obligations[0]!.obligationId,
        quotedCase.obligations[0]!.obligationId,
      ],
      gaps: [],
      sources: [],
    },
  };
  return {
    source,
    implementationPlan,
    interactionAcceptancePlan,
    slices: [
      {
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

const inputSlots = ['/sku~1~0', '/quantity', '/unit_price_minor'].map(
  (pointer) => ({ pointer, locator: null }),
);

function linkedSection(
  tasks: string,
  interactions: string,
  occurrence: typeof direct,
) {
  const label = `\`${occurrence.flowId}\` / \`${occurrence.occurrenceId}\``;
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
    const { tasks, interactions, template } =
      renderInteractionDelivery(context);
    const directSection = linkedSection(tasks, interactions, direct);
    const quotedSection = linkedSection(tasks, interactions, quoted);
    expect(tasks).toContain(`slices/${sliceKey}.json`);
    expect(tasks).toContain('## 采购签约\n\n### 客户端');
    expect(interactions).toContain(`(tasks.md#${taskId})`);
    expect(directSection).toContain(`\`${directOperation}\``);
    expect(directSection).toContain('4500');
    expect(directSection).not.toContain(quotedPrerequisite.occurrenceId);
    expect(quotedSection).toContain(`\`${quotedOperation}\``);
    expect(quotedSection).toContain(quotedPrerequisite.occurrenceId);
    expect(quotedSection).toContain('ev:sign-commodity-order');
    expect(quotedSection).toContain('15000');
    expect(quotedSection).toContain('的界面展示要求尚未声明');
    expect(interactions).toContain('由服务端核算');
    expect(interactions).toContain('缺少签约资格 · 停止当前操作');
    expect(interactions).toContain(approvalGap);
    expect(tasks).toContain(approvalGap);
    expect(template.data.specificationDigest).toBe(
      digestOf(context.interactionAcceptancePlan),
    );
    expect(template.source).toEqual(context.source);
    expect(template.data.bindings).toEqual([
      {
        ...direct,
        interactionId,
        implementationTaskRef: taskId,
        clientObligationIds:
          context.interactionAcceptancePlan.data.scenes[0]!
            .clientObligationRefs,
        action: null,
        inputs: inputSlots,
        observations: [displayPointer, '/receipt'].map((pointer) => ({
          pointer,
          locator: null,
          interpretation: null,
        })),
      },
      {
        ...quoted,
        interactionId,
        implementationTaskRef: taskId,
        clientObligationIds:
          context.interactionAcceptancePlan.data.scenes[1]!
            .clientObligationRefs,
        action: null,
        inputs: inputSlots,
        observations: [],
      },
    ]);
    expect(
      validateInteractionDelivery(
        context,
        JSON.parse(JSON.stringify(template)),
      ),
    ).toEqual(template);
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
      observations: [],
    });
    context.implementationPlan.data.tasks[0]!.interactionRefs.push(
      quoteInteractionId,
    );
    const plan = context.interactionAcceptancePlan.data;
    plan.scenes[1]!.interactionId = quoteInteractionId;
    for (const obligation of plan.clientObligations)
      if (obligation.occurrence.flowId === quoted.flowId)
        obligation.interactionId = quoteInteractionId;
    for (const refs of [
      context.implementationPlan.data.interactions,
      plan.interactions,
    ]) {
      refs[0]!.occurrences = [direct];
      refs.push({
        interactionId: quoteInteractionId,
        sliceKey,
        occurrences: [quoted],
      });
    }

    const { tasks, interactions, template } =
      renderInteractionDelivery(context);
    expect(linkedSection(tasks, interactions, direct)).toContain(
      directOperation,
    );
    expect(linkedSection(tasks, interactions, quoted)).toContain(
      quotedOperation,
    );
    expect(
      template.data.bindings.map(({ interactionId }) => interactionId),
    ).toEqual([interactionId, quoteInteractionId]);
    expect(validateInteractionDelivery(context, template)).toEqual(template);
  });

  it('retains a reason and no slots when approval has no executable authored scenario', () => {
    const context = fixture();
    const { data } = context.interactionAcceptancePlan;
    data.scenes = [];
    data.clientObligations = [];
    data.gaps.push({
      kind: 'uncompiled',
      refs: ['purchase-approval#approve'],
      message: approvalGap,
    });
    const { interactions, template } = renderInteractionDelivery(context);
    expect(template.data.bindings).toEqual([]);
    expect(template.data.emptyReason).toBe(approvalGap);
    expect(interactions).toContain(approvalGap);
    expect(interactions).toContain('没有可执行的客户端场景');
    expect(validateInteractionDelivery(context, template)).toEqual(template);
    const tampered = structuredClone(template);
    delete tampered.data.emptyReason;
    expect(() => validateInteractionDelivery(context, tampered)).toThrow(
      /empty reason/,
    );
  });

  it('does not turn a derived HTTP case into a client scenario', () => {
    const context = fixture();
    context.slices[0]!.data.cases[1]!.origin = 'derived';
    const { interactions, template } = renderInteractionDelivery(context);
    expect(template.data.bindings.map(({ flowId }) => flowId)).toEqual([
      direct.flowId,
    ]);
    expect(interactions).not.toContain(`#### \`${quoted.flowId}\``);
    const withDerivedBinding = structuredClone(template);
    withDerivedBinding.data.bindings.push({
      ...withDerivedBinding.data.bindings[0]!,
      ...quoted,
    });
    expect(() =>
      validateInteractionDelivery(context, withDerivedBinding),
    ).toThrow(/unexpected binding/);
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
    const directScene = context.interactionAcceptancePlan.data.scenes[0]!;
    directScene.actions.splice(1, 0, {
      kind: 'wait',
      conditionRef: 'receipt-or-deadline',
    });
    directScene.terminationConditions = [
      '已读取订单回执',
      '已经到达业务截止点',
    ];
    const { tasks, interactions } = renderInteractionDelivery(context);
    const pending = linkedSection(tasks, interactions, direct);
    expect(pending).toContain('**响应状态** `202`');
    expect(pending).toContain('`open` · `completed` · `breached`');
    expect(pending).toContain('最多读取 20 次 · `ev:result`');
    expect(pending).toContain('`order-receipt` · `read-receipt` · `buyer`');
    expect(pending).toContain('等待 `receipt-or-deadline`');
    expect(pending).toContain('已经到达业务截止点');
    expect(linkedSection(tasks, interactions, quoted)).not.toContain(
      '`order-receipt`',
    );
  });

  it('rejects a template containing a populated locator', () => {
    const context = fixture();
    const template = structuredClone(
      renderInteractionDelivery(context).template,
    );
    const invalid = {
      ...template,
      data: {
        ...template.data,
        bindings: template.data.bindings.map((binding) => ({
          ...binding,
          action: { testId: 'sign' },
        })),
      },
    };
    expect(() => validateInteractionDelivery(context, invalid)).toThrow(
      /CLIENT_BINDING_TEMPLATE_SHAPE/,
    );
  });

  const tampering: [
    string,
    (template: ClientBindingTemplate) => void,
    RegExp,
  ][] = [
    [
      'a stale source',
      (template) => {
        template.source.modelDigest = digestOf('older model');
      },
      /source or specification digest/,
    ],
    [
      'a stale specification',
      (template) => {
        template.data.specificationDigest = digestOf('older plan');
      },
      /source or specification digest/,
    ],
    [
      'an omitted scenario',
      (template) => {
        template.data.bindings.shift();
      },
      /missing binding/,
    ],
    [
      'a duplicate scenario',
      (template) => {
        template.data.bindings.push(template.data.bindings[0]!);
      },
      /duplicate reference/,
    ],
    [
      'a mismatched flow',
      (template) => {
        template.data.bindings[0]!.flowId = quoted.flowId;
      },
      /missing binding/,
    ],
    [
      'a mismatched interaction',
      (template) => {
        template.data.bindings[0]!.interactionId = 'other-interaction';
      },
      /missing binding/,
    ],
    [
      'an occurrence swap',
      (template) => {
        const [first, second] = template.data.bindings;
        [first!.occurrenceId, second!.occurrenceId] = [
          second!.occurrenceId,
          first!.occurrenceId,
        ];
      },
      /missing binding/,
    ],
    [
      'a service task',
      (template) => {
        template.data.bindings[0]!.implementationTaskRef = approvalTaskId;
      },
      /wrong implementation task/,
    ],
    [
      'an obligation from another scene',
      (template) => {
        template.data.bindings[0]!.clientObligationIds[0] =
          template.data.bindings[1]!.clientObligationIds[0]!;
      },
      /unknown or duplicate client obligation/,
    ],
    [
      'an omitted obligation',
      (template) => {
        template.data.bindings[0]!.clientObligationIds.pop();
      },
      /missing client obligation/,
    ],
    [
      'an omitted input',
      (template) => {
        template.data.bindings[0]!.inputs.shift();
      },
      /missing input pointer/,
    ],
    [
      'a server-owned input',
      (template) => {
        template.data.bindings[0]!.inputs.push({
          pointer: displayPointer,
          locator: null,
        });
      },
      /unknown or duplicate input pointer/,
    ],
    [
      'a duplicate input',
      (template) => {
        template.data.bindings[0]!.inputs.push(
          template.data.bindings[0]!.inputs[0]!,
        );
      },
      /unknown or duplicate input pointer/,
    ],
    [
      'an omitted observation',
      (template) => {
        template.data.bindings[0]!.observations = [];
      },
      /missing observation pointer/,
    ],
    [
      'a duplicate observation',
      (template) => {
        template.data.bindings[0]!.observations.push(
          template.data.bindings[0]!.observations[0]!,
        );
      },
      /unknown or duplicate observation pointer/,
    ],
    [
      'an undeclared observation',
      (template) => {
        template.data.bindings[1]!.observations.push({
          pointer: displayPointer,
          locator: null,
          interpretation: null,
        });
      },
      /unknown or duplicate observation pointer/,
    ],
  ];

  it.each(tampering)(
    'rejects %s during export validation',
    (_label, mutate, error) => {
      const context = fixture();
      const template = structuredClone(
        renderInteractionDelivery(context).template,
      );
      mutate(template);
      expect(() => validateInteractionDelivery(context, template)).toThrow(
        error,
      );
    },
  );
});
