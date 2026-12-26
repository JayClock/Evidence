import { describe, expect, it } from 'vitest';
import { executeOperator } from '@evidence/model-session';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from './projectSuite.js';
import { buildAcceptancePlan } from './acceptancePlan.js';
import {
  synthesizeReadStories,
  buildDeliveryRoutes,
} from '@evidence/api/delivery';
import { createAcceptanceModel, EXAMPLE_AS_OF } from '@evidence/api/testing';
import {
  createCapabilityModel,
  createPaymentStory,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';

const getStep = (
  model: ReturnType<typeof createAcceptanceModel>,
  entity = '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
) => model.stories[0]!.steps.find((step) => step.workObjectRef === entity)!;

function modelWithInheritedQuantity() {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const signed = story.steps[0]!;
  const request = story.steps[1]!;
  const quantity = model.entities
    .find(({ id }) => id === request.workObjectRef)!
    .attributes!.find(({ name }) => name === 'quantity')!;
  model.entities
    .find(({ id }) => id === signed.workObjectRef)!
    .attributes!.push({ ...quantity });
  quantity.source = {
    kind: 'reference',
    entityRef: signed.workObjectRef,
    attribute: 'quantity',
  };
  signed.values.quantity = request.values.quantity;
  delete request.values.quantity;
  return { model, story, signed, request, confirmation: story.steps[2]! };
}

describe('native story acceptance projection', () => {
  it.each([
    [403, 'role.forbidden'],
    [404, 'resource.missing'],
  ] as const)('derives HTTP ownership probes for %i %s', (status, code) => {
    const {
      delivery: { auth },
      acceptance,
    } = workspaceConfigSchema.parse({
      acceptance: { ownership: { mode: 'strict', rejectionStatus: status } },
    });
    const model = createAcceptanceModel();
    const delivery = buildDelivery(model);
    const plan = buildAcceptancePlan(
      model,
      projectAcceptanceTests(
        model,
        delivery.routes,
        undefined,
        delivery.openapi,
        {
          delivery,
          execution: { auth, acceptance },
        },
      ),
    );
    const foreign = plan.data.flows.filter(
      ({ derivation }) => derivation?.rule === 'auth.foreign_instance',
    );
    expect(foreign.length).toBeGreaterThan(0);
    for (const flow of foreign)
      expect(flow.steps.at(-1)).toMatchObject({
        actorSlot: 'foreign',
        status,
        assertions: {
          '$.status': status,
          '$.code': code,
          '$.type': `https://evidence.local/problems/${code}`,
        },
      });
  });

  it('reports the canonical step ref for a binding gap and compiles an independently selected story', () => {
    const model = createAcceptanceModel();
    const main = model.stories[0]!;
    model.stories.push({ ...main, id: 'sign-only', steps: [main.steps[0]!] });
    const routes = buildDeliveryRoutes(model).filter(
      (route) => route.purpose !== 'request',
    );
    expect(
      projectAcceptanceTests(model, routes).partialStories[0]?.steps[1],
    ).toMatchObject({
      stepId: 'requested',
      status: 'frontier',
      ownGaps: [expect.objectContaining({ kind: 'unbound_route' })],
    });
    expect(
      projectAcceptanceTests(model, routes, 'sign-only').flows[0]!.steps,
    ).toHaveLength(1);
  });
  it('carries optional model tags into projected flows', () => {
    const model = createAcceptanceModel();
    model.stories[0]!.tags = ['dod', 'payment'];
    expect(projectAcceptanceTests(model).flows[0]?.tags).toEqual([
      'dod',
      'payment',
    ]);
  });
  it('elects the cheapest synchronous root and keeps same-tier forks behind their parents', () => {
    const model = createAcceptanceModel();
    const primary = model.stories[0]!;
    model.stories.push(
      { ...primary, id: 'sign-only', steps: [primary.steps[0]!] },
      {
        ...primary,
        id: 'a-fork',
        kind: 'breach_branch',
        forkedFrom: { storyId: primary.id, stepId: 'requested' },
        steps: [{ ...primary.steps[2]!, basedOn: ['payment#requested'] }],
      },
    );
    const project = () =>
      projectAcceptanceTests(model, undefined, undefined, undefined, {
        includeDerivedNegative: false,
      });
    const projection = project();
    expect(
      projection.flows
        .filter((f) => !model.readStories.some((r) => r.id === f.id))
        .map(({ id, tier, parentFlowId }) => [id, tier, parentFlowId]),
    ).toEqual([
      ['sign-only', 'smoke', undefined],
      ['payment', 'happy', undefined],
      ['a-fork', 'happy', 'payment'],
    ]);
    model.stories.reverse();
    expect(project().flows.map(({ id }) => id)).toEqual(
      projection.flows.map(({ id }) => id),
    );
  });
  it('orders same-tier flows by transitive prerequisite and fork depth before async cost', () => {
    const model = createAcceptanceModel();
    const payment = model.stories[0]!;
    const [signed, requested] = payment.steps;
    const request = model.entities.find(
      ({ id }) => id === requested!.workObjectRef,
    );
    if (request?.category !== 'evidence') throw new Error('Missing request');
    request.asyncAcceptance = true;
    const sign = (id: string) => ({
      ...signed!,
      values: { ...signed!.values, id },
    });
    model.stories.push(
      { ...payment, id: 'sign-only', steps: [signed!] },
      {
        ...payment,
        id: 'z-follow-up',
        prerequisites: [{ storyId: 'payment', stepId: 'signed' }],
        steps: [
          sign('agreement-002'),
          { ...sign('agreement-003'), id: 'signed-again', sequence: 2 },
        ],
      },
      {
        ...payment,
        id: 'a-fork',
        kind: 'breach_branch',
        forkedFrom: { storyId: 'payment', stepId: 'requested' },
        prerequisites: [{ storyId: 'z-follow-up', stepId: 'signed' }],
        steps: [sign('agreement-004')],
      },
    );
    const project = (storyId?: string) =>
      projectAcceptanceTests(model, undefined, storyId, undefined, {
        includeDerivedNegative: false,
      });
    const order = [
      ['sign-only', 'smoke'],
      ['payment', 'happy'],
      ['z-follow-up', 'happy'],
      ['a-fork', 'happy'],
    ];
    expect(
      project()
        .flows.filter((f) => !model.readStories.some((r) => r.id === f.id))
        .map(({ id, tier }) => [id, tier]),
    ).toEqual(order);
    model.stories.reverse();
    expect(
      project()
        .flows.filter((f) => !model.readStories.some((r) => r.id === f.id))
        .map(({ id, tier }) => [id, tier]),
    ).toEqual(order);
    expect(project('z-follow-up').flows).toMatchObject([
      { id: 'z-follow-up', tier: 'happy' },
    ]);
  });
  it('orders causality, derives assertions and captures modeled IDs without mutating inputs', () => {
    const model = createAcceptanceModel(),
      before = structuredClone(model);
    const projection = projectAcceptanceTests(model);
    const steps = projection.flows[0]!.steps;
    expect(steps.map((step) => step.route.purpose)).toEqual([
      'sign',
      'read',
      'request',
      'read',
      'confirm',
    ]);
    const submitted = steps[2]!;
    const discovery = steps[3]!;
    const confirmation = steps[4]!;
    expect(submitted.forbiddenLinkRels).toContain('ev:confirm-payment');
    expect(discovery).toMatchObject({
      actingRoleRef: confirmation.actingRoleRef,
      navigation: { kind: 'follow-location', fromStepRef: submitted.ref },
      requiredLinkRels: expect.arrayContaining(['ev:confirm-payment']),
    });
    expect(confirmation.navigation).toEqual({
      kind: 'follow-hal',
      fromStepRef: discovery.ref,
      rel: 'ev:confirm-payment',
    });
    expect(confirmation.assertions['$["total_amount"]']).toBe(500);
    expect(confirmation.inputs).not.toHaveProperty('total_amount');
    expect(confirmation.inputs).not.toHaveProperty('confirmed_at');
    expect(confirmation.inputs).toEqual({});
    expect(confirmation).toMatchObject({
      generatedId: 'confirmation-001',
      assertions: { '$["id"]': 'confirmation-001' },
    });
    expect(steps.every(({ inputs }) => !Object.hasOwn(inputs, 'id'))).toBe(
      true,
    );
    expect(Object.values(submitted.captures)).toContain('$.id');
    expect(confirmation.parameters.paymentRequestId).toBeDefined();
    expect(model).toEqual(before);
    expect(projectAcceptanceTests(model)).toEqual(projection);
  });
  it('derives from omitted inherited values and stamps, including on a later receipt', () => {
    const { model, story, request, confirmation } =
      modelWithInheritedQuantity();
    delete request.values.started_at;
    delete confirmation.values.total_amount;
    model.entities
      .find(({ id }) => id === request.workObjectRef)!
      .attributes!.push({
        name: 'billable_quantity',
        derivedByRuleRef: 'rule.billable-quantity',
        label: '计费数量',
        meaning: '按申请时点确定的计费数量。',
        valueType: 'int',
        required: true,
      });
    model.rules.push({
      type: 'rule',
      id: 'rule.billable-quantity',
      kind: 'derivation',
      label: '计算计费数量',
      description: '使用请求时间和合同约定数量。',
      contextRef: story.primaryContextRef,
      bindings: { request: { ref: request.workObjectRef } },
      expression: `request.started_at == timestamp('${EXAMPLE_AS_OF}') ? request.quantity : 0`,
      resultType: 'int',
      target: {
        entityRef: request.workObjectRef,
        attribute: 'billable_quantity',
      },
    });
    model.rules.find(({ id }) => id === 'rule.total-amount')!.expression =
      'double(request.billable_quantity) * request.unit_price';
    const projection = projectAcceptanceTests(model, undefined, story.id);
    expect(projection.partialStories).toEqual([]);
    const steps = projection.flows.find(({ id }) => id === story.id)!.steps;
    const submitted = steps.find(({ route }) => route.purpose === 'request')!;
    expect(submitted.inputs).toEqual({
      unit_price: 50,
      expired_at: request.values.expired_at,
    });
    expect(submitted.assertions).toMatchObject({
      '$["quantity"]': 10,
      '$["started_at"]': EXAMPLE_AS_OF,
      '$["billable_quantity"]': 10,
    });
    expect(
      steps.find(({ route }) => route.purpose === 'confirm')!.assertions,
    ).toMatchObject({ '$["total_amount"]': 500 });
  });

  it('requires a pricing sample without exposing it in the caller request', () => {
    const model = createCapabilityModel();
    const story = createPaymentStory();
    model.stories.push(story);
    const sign = story.steps[0]!;
    sign.values.assessment = 'assessment-001';
    const contract = model.entities.find(
      ({ id }) => id === sign.workObjectRef,
    )!;
    const quantity = contract.attributes!.find(
      ({ name }) => name === 'quantity',
    )!;
    const identity = {
      name: 'id',
      label: 'ID',
      meaning: '实例标识',
      valueType: 'id' as const,
      required: true,
    };
    // The same provider output supplies two fields; the story mocks it once.
    contract.attributes!.push(
      identity,
      { ...quantity, name: 'unit_price_minor' },
      { ...quantity, name: 'assessed_unit_price' },
    );
    delete quantity.source;
    sign.values.quantity = 20;
    story.steps[2]!.values.paid_minor_units = 25000;
    model.rules.find(({ id }) => id === 'rule.contract-total')!.expression =
      'contract.quantity * contract.unit_price_minor';
    const request = story.steps[1]!;
    model.relationships.push({
      type: 'relationship',
      id: 'relation.seller-sales-plays-seller',
      kind: 'plays_role',
      sourceRef: model.entities.find(({ key }) => key === 'party.seller-sales')!
        .id,
      targetRef: request.actorRef,
      label: '经办卖方角色',
    });
    const attributes = model.entities.find(
      ({ id }) => id === request.workObjectRef,
    )!.attributes!;
    attributes.push(identity);
    const amount = attributes.find(
      ({ name }) => name === 'requested_minor_units',
    )!;
    amount.derivedByRuleRef = 'rule.request-amount';
    delete request.values.requested_minor_units;
    model.rules.push({
      type: 'rule',
      id: amount.derivedByRuleRef,
      kind: 'derivation',
      label: '付款请求金额',
      description: '按核定数量计算付款金额。',
      contextRef: story.primaryContextRef,
      bindings: { contract: { ref: contract.id } },
      expression: 'contract.quantity * contract.assessed_unit_price',
      resultType: 'int',
      target: { entityRef: request.workObjectRef, attribute: amount.name },
    });
    expect(() => projectAcceptanceTests(model, undefined, story.id)).toThrow(
      'values.unit_price_minor: [story.observation.required]',
    );
    expect(
      projectAcceptanceTests(model, undefined, story.id, undefined, {
        isolatePrefixes: true,
      }).storyReadiness.find(({ storyId }) => storyId === story.id)?.steps[0]
        ?.ownGaps,
    ).toContainEqual(
      expect.objectContaining({
        kind: 'missing_required_observation',
        fieldName: 'unit_price_minor',
      }),
    );
    sign.values.unit_price_minor = 1250;
    sign.values.total_minor_units = 25000;
    expect(() => projectAcceptanceTests(model, undefined, story.id)).toThrow(
      'values.total_minor_units: [story.value]',
    );
    delete sign.values.total_minor_units;
    const projection = projectAcceptanceTests(model, undefined, story.id);
    expect(
      projection.storyReadiness
        .find(({ storyId }) => storyId === story.id)
        ?.steps.map(({ status }) => status),
    ).toEqual(['compiled', 'compiled', 'compiled']);
    const steps = projection.flows.find(({ id }) => id === story.id)!.steps;
    expect(steps.find(({ route }) => route.purpose === 'sign')?.inputs).toEqual(
      { quantity: 20 },
    );
    expect(
      steps.find(({ route }) => route.purpose === 'request')?.assertions,
    ).toMatchObject({ '$["requested_minor_units"]': 25000 });
  });

  it('reports a conflicting assertion about an upstream reference', () => {
    const { model, story, request } = modelWithInheritedQuantity();
    request.expect = { '$["quantity"]': 99 };
    expect(
      projectAcceptanceTests(model).storyReadiness.find(
        ({ storyId }) => storyId === story.id,
      )?.steps[1],
    ).toMatchObject({
      status: 'frontier',
      ownGaps: [
        {
          kind: 'invalid_example_attribute',
          message: expect.stringContaining('conflicting assertion'),
        },
      ],
    });
  });

  it('reports missing upstream evidence and a missing caller deadline as distinct gaps', () => {
    const { model, story, request, confirmation } =
      modelWithInheritedQuantity();
    model.entities
      .find(({ id }) => id === request.workObjectRef)!
      .attributes!.push({
        name: 'prior_confirmation_id',
        label: '前次确认 ID',
        meaning: '来自前次付款确认。',
        valueType: 'id',
        required: true,
        source: {
          kind: 'reference',
          entityRef: confirmation.workObjectRef,
          attribute: 'id',
        },
      });
    delete request.values.expired_at;
    expect(
      projectAcceptanceTests(model, undefined, undefined, undefined, {
        isolatePrefixes: true,
      }).storyReadiness.find(({ storyId }) => storyId === story.id)?.steps[1],
    ).toMatchObject({
      status: 'frontier',
      ownGaps: expect.arrayContaining([
        expect.objectContaining({
          kind: 'missing_causal_dependency',
          fieldName: 'prior_confirmation_id',
        }),
        expect.objectContaining({
          kind: 'missing_required_input',
          fieldName: 'expired_at',
        }),
      ]),
    });
  });

  it('prefers a directly referenced renewal to an older contract on another branch', () => {
    const { model, story, signed, request } = modelWithInheritedQuantity();
    story.steps = [
      signed,
      {
        ...request,
        id: 'older-request',
        values: { ...request.values, id: 'request-older' },
      },
      {
        ...signed,
        id: 'renewed',
        sequence: 3,
        basedOn: [signed.id],
        values: { ...signed.values, id: 'agreement-renewed', quantity: 15 },
      },
      {
        ...request,
        sequence: 4,
        basedOn: ['older-request', 'renewed'],
        pathParameters: {
          contractId: { stepRef: 'renewed', jsonpath: '$.id' },
        },
      },
    ];
    model.readStories = [];
    const projection = projectAcceptanceTests(model, undefined, story.id);
    expect(projection.partialStories).toEqual([]);
    expect(
      projection.flows.find(({ id }) => id === story.id)!.steps.at(-1),
    ).toMatchObject({
      ref: 'payment#requested',
      assertions: { '$["quantity"]': 15 },
    });
  });

  it('projects a delegated callback without giving it the request action', () => {
    const before = createAcceptanceModel();
    const confirmationRef = getStep(before).workObjectRef;
    const traced = executeOperator(before, {
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: confirmationRef,
        boundaryRoles: [
          { key: 'role.gateway', label: '支付通知方', kind: 'third_party' },
        ],
      },
    });
    const roleRef = traced.createdEntities[0]!.id;
    const model = structuredClone(
      executeOperator(traced.document, {
        operator: 'upsert_entities',
        input: {
          entities: [
            { ref: confirmationRef, callbackRoleRefs: ['role.gateway'] },
          ],
        },
      }).document,
    );
    getStep(model).actorRef = roleRef;

    const projection = projectAcceptanceTests(model);
    expect(
      projection.flows[0]!.steps.find(
        ({ route }) => route.purpose === 'confirm',
      ),
    ).toMatchObject({
      navigation: { kind: 'entry' },
      actingRoleRef: roleRef,
      status: 201,
      route: {
        purpose: 'confirm',
        itemPath: '/payment-confirmations/{paymentConfirmationId}',
      },
    });
    getStep(model, '186b3e07-8be8-5cea-ad93-f899c416d066').actorRef = roleRef;
    expect(
      JSON.stringify(projectAcceptanceTests(model).partialStories),
    ).toContain(
      'cannot call route.request.186b3e07-8be8-5cea-ad93-f899c416d066',
    );
  });
  it('selects and binds a compensation command from the breached request example', () => {
    let model = createAcceptanceModel();
    const asOf = '2026-04-02T10:00:00Z';
    const expiredAt = '2026-04-04T10:00:00Z';
    const requestId = '186b3e07-8be8-5cea-ad93-f899c416d066';
    model = structuredClone(
      executeOperator(model, {
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: model.stories[0]!.primaryContextRef,
          breachOutcomes: [
            {
              requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
              condition: '未按期付款',
              breachRule: {
                id: 'rule.overdue-payment',
                label: '超期未付款',
                description: '超期未付款',
                expression: 'true',
                bindings: {},
                trigger: { event: 'on_deadline', subjectRef: requestId },
              },
              forkSource: {
                storyId: 'payment',
                stepId: 'requested',
                asOf,
                values: { expired_at: expiredAt },
              },
              outcome: {
                kind: 'remedy_pair',
                remedyRequest: {
                  key: 'request.penalty',
                  name: 'Penalty',
                  label: '违约金',
                  deadlineMeaning: '索赔后两天内支付',
                  responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
                },
                remedyConfirmation: {
                  key: 'confirmation.penalty',
                  name: 'Payment Confirmation',
                  label: '确认到账',
                  responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
                },
              },
            },
          ],
        },
      }).document,
    );
    model.readStories = synthesizeReadStories(model);
    const branch = model.stories[1]!;
    const projection = projectAcceptanceTests(model, undefined, branch.id);
    const { steps } = projection.flows[0]!;
    const claim = steps.find(({ route }) => route.purpose === 'compensate')!;
    const original = steps.find(
      ({ route }) => route.entityRef === '186b3e07-8be8-5cea-ad93-f899c416d066',
    )!;
    expect(claim.route.path).toContain(
      '/payment-requests/{paymentRequestId}/compensations/penalty',
    );
    expect(original.captures[claim.parameters.paymentRequestId!]).toBe('$.id');
    const discovery = steps.find(({ ref }) => ref === `${claim.ref}#discover`)!;
    expect(discovery).toMatchObject({
      assertions: { '$.requestState': 'breached' },
      requiredLinkRels: expect.arrayContaining(['ev:compensate-penalty']),
      forbiddenLinkRels: ['ev:confirm-payment'],
    });
    expect(
      steps.find(({ ref }) => ref === `${claim.ref}#remedies`),
    ).toMatchObject({
      assertions: { '$.requestState': 'breached' },
      requiredLinkRels: expect.arrayContaining(['ev:remedy']),
    });
    expect(claim.requiredLinkRels).toContain('ev:breached-request');
    expect(claim).toMatchObject({
      navigation: {
        kind: 'follow-hal',
        fromStepRef: discovery.ref,
        rel: 'ev:compensate-penalty',
      },
      asOf,
      assertions: { '$["started_at"]': asOf, '$["expired_at"]': expiredAt },
    });
    const actualDue = model.stories[0]!.steps.find(
      ({ id }) => id === 'requested',
    )!.values.expired_at as string;
    const authoredClock = branch.steps[0]!.asOf;
    branch.forkedFrom!.asOf = model.stories[0]!.steps.find(
      ({ id }) => id === 'requested',
    )!.asOf;
    for (const at of [
      new Date(Date.parse(actualDue) - 1).toISOString(),
      actualDue,
    ]) {
      branch.steps[0]!.asOf = at;
      expect(() => projectAcceptanceTests(model, undefined, branch.id)).toThrow(
        /story.fork.*deadline/,
      );
    }
    branch.steps[0]!.asOf = authoredClock;
    expect(
      projectAcceptanceTests(model, undefined, branch.id).partialStories,
    ).toEqual([]);
    branch.steps[0]!.basedOn = ['payment#signed'];
    expect(
      JSON.stringify(projectAcceptanceTests(model).partialStories),
    ).toContain('requires one breach branch');
  });
  it.each([
    ['eligibility', 'before_emit', 0, 422, 'guard.rejected'],
    ['precondition', 'before_emit', -1, 409, 'guard.rejected'],
    ['invariant', 'on_emit', -20, 409, 'invariant.violated'],
  ] as const)(
    'derives and verifies the %s rejection at the authored prefix',
    (kind, event, quantity: number, status, code) => {
      const model = createAcceptanceModel();
      const step = model.stories[0]!.steps[1]!;
      const example = {
        id: 'nonpositive',
        title: '拒绝非正数量',
        storyId: 'payment',
        atStepId: step.id,
        inputs: { quantity },
        expect: { '$.detail': '数量必须大于零' },
      };
      const ruleRef = 'rule.minimum-quantity';
      model.rules.push({
        type: 'rule',
        id: ruleRef,
        kind,
        label: '最小订购量',
        description: '数量必须大于零',
        contextRef: model.stories[0]!.primaryContextRef,
        trigger: { event, subjectRef: step.workObjectRef },
        bindings: { request: { ref: step.workObjectRef } },
        expression: 'request.quantity > 0',
        resultType: 'bool',
        counterexamples: [example],
      });
      const project = () => projectAcceptanceTests(model);
      const flow = project().flows.find(
        ({ origin }) => origin === 'rule_counterexample',
      )!;
      expect(flow.steps.map(({ status }) => status)).toEqual([
        201,
        200,
        status,
      ]);
      expect(flow.steps.at(-1)).toMatchObject({
        inputs: { quantity },
        assertions: {
          '$.status': status,
          '$.code': code,
          '$.type': `https://evidence.local/problems/${code}`,
          '$.failedRuleRef': ruleRef,
          '$.detail': '数量必须大于零',
        },
      });
      example.expect['$.detail'] = '其他原因';
      expect(project).toThrow(
        "runtime response disagrees with assertion '$.detail'",
      );
      example.expect['$.detail'] = '数量必须大于零';
      model.rules.unshift({
        ...fixtureRuleOfKind(model.rules.at(-1), kind),
        id: 'rule.other',
        counterexamples: [],
      });
      expect(project).toThrow(
        `runtime returned ${status} ${code} (rule.other), expected ${status} ${code} (${ruleRef})`,
      );
      model.rules.shift();
      example.inputs.quantity = Math.abs(quantity) + 1;
      expect(project).toThrow('runtime accepted the counterexample');
      example.atStepId = 'renamed';
      expect(project).toThrow('unknown counterexample target');
    },
  );
  it('omits a receipt from the HTTP prefix when the rule case only cites the signed agreement', () => {
    const model = createAcceptanceModel();
    const story = model.stories[0]!;
    const [signed, request, receipt] = story.steps;
    story.steps.push({
      ...request!,
      id: 'next-request',
      sequence: 4,
      values: { ...request!.values, id: 'request-002', quantity: 20 },
      basedOn: [receipt!.id],
    });
    model.rules.push({
      type: 'rule',
      id: 'rule.previous-payment',
      kind: 'precondition',
      label: '前一笔付款',
      description: '超过十件需要前一笔付款凭证',
      contextRef: story.primaryContextRef,
      trigger: { event: 'before_emit', subjectRef: request!.workObjectRef },
      bindings: {
        request: { ref: request!.workObjectRef },
        receipts: { ref: receipt!.workObjectRef, cardinality: 'many' },
      },
      expression: 'request.quantity <= 10 || size(receipts) > 0',
      resultType: 'bool',
      counterexamples: [
        {
          id: 'unpaid',
          title: '未付款就追加订购',
          storyId: story.id,
          atStepId: 'next-request',
          basedOn: [signed!.id],
        },
      ],
    });
    const projection = projectAcceptanceTests(model, undefined, story.id);
    expect(projection.partialStories).toEqual([]);
    const rejected = projection.flows.find(
      ({ counterexample }) => counterexample?.counterexampleId === 'unpaid',
    );
    expect(rejected?.steps.map(({ ref }) => ref)).toEqual([
      'payment#signed',
      'rule__rule.previous-payment__unpaid#reject',
    ]);
    expect(rejected?.steps.at(-1)).toMatchObject({
      status: 409,
      dependencies: ['payment#signed'],
      assertions: { '$.failedRuleRef': 'rule.previous-payment' },
    });
  });
  it('does not turn documentation-only examples into executable tests', () => {
    const model = createAcceptanceModel();
    model.stories = [];
    model.readStories = [];
    expect(projectAcceptanceTests(model)).toMatchObject({
      flows: [],
      storyReadiness: [],
    });
  });
  it.each([
    [
      'missing dependency',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model), {
          basedOn: ['request.missing#none'],
        }),
      'preceding',
    ],
    [
      'cycle',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model, '99473381-f84a-57cd-a9e8-8d41c8866698'), {
          basedOn: ['confirmed'],
        }),
      'preceding',
    ],
    [
      'cross-flow',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model), { basedOn: ['other#requested'] }),
      'preceding',
    ],
    [
      'wrong role',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model), {
          actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        }),
      'cannot call',
    ],
    [
      'obsolete status override',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model), { expectedStatus: 418 }),
      'Unrecognized key',
    ],
    [
      'oracle mismatch',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model), { expect: { '$["total_amount"]': 501 } }),
      'conflicting assertion',
    ],
    [
      'stamp override',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model).values, {
          confirmed_at: '2026-03-31T11:00:00Z',
        }),
      "non-input attribute 'confirmed_at'",
    ],
    [
      'time travel',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model), {
          asOf: '2020-01-01T00:00:00Z',
        }),
      'clock',
    ],
    [
      'missing path binding',
      (model: ReturnType<typeof createAcceptanceModel>) =>
        Object.assign(getStep(model), { basedOn: [] }),
      'requires one',
    ],
    [
      'invalid raw input',
      (model: ReturnType<typeof createAcceptanceModel>) => {
        delete getStep(model, '186b3e07-8be8-5cea-ad93-f899c416d066').values
          .quantity;
      },
      'missing required input',
    ],
  ])('fails closed for %s', (_name, mutate, message) => {
    const model = createAcceptanceModel();
    mutate(model);
    if (
      [
        'cycle',
        'obsolete status override',
        'time travel',
        'stamp override',
        'invalid raw input',
      ].includes(_name)
    )
      expect(() => projectAcceptanceTests(model)).toThrow(message);
    else
      expect(
        JSON.stringify(projectAcceptanceTests(model).storyReadiness),
      ).toContain(message);
  });
  it('refuses ambiguous rule bindings', () => {
    const model = createAcceptanceModel();
    model.stories[0]!.steps.push({
      ...getStep(model, '186b3e07-8be8-5cea-ad93-f899c416d066'),
      id: 'another',
      values: {
        ...getStep(model, '186b3e07-8be8-5cea-ad93-f899c416d066').values,
        id: 'request-002',
      },
      sequence: 3,
    });
    getStep(model).sequence = 4;
    Object.assign(getStep(model), {
      basedOn: ['requested', 'another'],
    });
    expect(
      JSON.stringify(projectAcceptanceTests(model).partialStories),
    ).toContain('found 2');
  });
  it('supports an explicit JSONPath capture for nonstandard IDs', () => {
    const model = createAcceptanceModel();
    Object.assign(getStep(model), {
      pathParameters: {
        paymentRequestId: {
          stepRef: 'requested',
          jsonpath: '$.reference',
        },
      },
    });
    const steps = projectAcceptanceTests(model).flows[0]!.steps;
    expect(
      Object.values(
        steps.find(({ route }) => route.purpose === 'request')!.captures,
      ),
    ).toContain('$.reference');
  });
  it('keeps independent authored flows separate', () => {
    const model = createAcceptanceModel();
    model.stories.push({
      ...model.stories[0]!,
      id: 'other',
      steps: [
        structuredClone(getStep(model, '99473381-f84a-57cd-a9e8-8d41c8866698')),
      ],
    });
    const projection = projectAcceptanceTests(model);
    expect(
      projection.flows
        .filter(
          ({ origin, id }) =>
            origin === 'authored' &&
            !model.readStories.some((s) => s.id === id),
        )
        .map((flow) => flow.steps.length)
        .sort(),
    ).toEqual([1, 5]);
  });
});

it('selects proposal signing from example causality and captures business-named URI parameters', () => {
  const model = createAcceptanceModel();
  model.relationships.find(
    (edge) =>
      edge.sourceRef === '0d26abae-2c9c-5122-a989-fc0c6f98f345' &&
      edge.targetRef === '453022f2-8c60-5ac9-aec0-e31038c1d46d',
  )!.sourceCardinality = { min: 0, max: 'many' };
  const payment = model.stories[0]!;
  const channel = model.entities.find(
    (entity) => entity.category === 'context' && entity.kind === 'pre_contract',
  )!;
  const negotiation = {
    ...payment,
    id: 'negotiation',
    primaryContextRef: channel.id,
    steps: [] as typeof payment.steps,
  };
  payment.prerequisites = [{ storyId: negotiation.id }];
  model.stories.push(negotiation);
  for (const [entityRef, label, role, parent] of [
    [
      '453022f2-8c60-5ac9-aec0-e31038c1d46d',
      'opened',
      '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
      undefined,
    ],
    [
      '0d26abae-2c9c-5122-a989-fc0c6f98f345',
      'offered',
      '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
      'opened',
    ],
  ] as const) {
    negotiation.steps.push({
      id: label,
      sequence: parent ? 2 : 1,
      workObjectRef: entityRef,
      actorRef: role,
      activity: parent ? '报价' : '询价',
      asOf: EXAMPLE_AS_OF,
      basedOn: parent ? [parent] : [],
      values: {
        id: label,
        expired_at: '2026-04-01T10:00:00Z',
      },
    });
  }
  Object.assign(getStep(model, '99473381-f84a-57cd-a9e8-8d41c8866698'), {
    basedOn: ['negotiation#offered'],
    actorRef: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
  });
  model.readStories = synthesizeReadStories(model);
  const projection = projectAcceptanceTests(model);
  const flow = projection.flows.find(({ id }) => id === payment.id)!;
  const steps = flow.steps.filter(({ route }) => route.method === 'POST');
  expect(steps.map((step) => step.route.purpose)).toEqual([
    'open',
    'propose',
    'sign',
    'request',
    'confirm',
  ]);
  expect(steps[2]!.route.path).toBe('/quotations/{quotationId}/agreements');
  expect(Object.keys(steps[2]!.parameters)).toEqual(['quotationId']);
  expect(steps[2]!.contextRef).toBe(steps[1]!.contextRef);
  expect(steps[2]!.contextRef).not.toBe(steps[3]!.contextRef);
  expect(steps[2]!.navigation).toMatchObject({
    kind: 'follow-hal',
    fromStepRef: `${steps[2]!.ref}#discover`,
    rel: 'ev:sign-agreement',
  });
});

it('compiles mandatory hypermedia and a confirmation-bound async result', () => {
  const model = createAcceptanceModel();
  const request = model.entities.find(
    ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
  );
  if (request?.category !== 'evidence') throw new Error('Missing request');
  request.asyncAcceptance = true;
  const smoke = projectAcceptanceTests(model).flows[0]!;
  expect(smoke.tier).toBe('smoke');
  const [sign, submitted, confirm] = smoke.steps.filter(
    ({ route }) => route.method === 'POST',
  );
  expect(sign).toMatchObject({
    status: 201,
    requiresLocation: true,
    requiredLinkRels: expect.arrayContaining(['self', 'curies']),
  });
  expect(submitted).toMatchObject({
    status: 202,
    requiresLocation: true,
    navigation: {
      kind: 'follow-hal',
      fromStepRef: 'payment#requested#discover',
      rel: 'ev:request-payment',
    },
    asyncPoll: {
      results: [
        {
          name: 'confirmation.payment',
          afterStepRef: 'payment#confirmed',
          readerRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        },
      ],
    },
  });
  expect(confirm!.requiredLinkRels).toContain('self');
  const primary = model.stories[0]!;
  model.stories.push({
    ...primary,
    id: 'sign-only',
    steps: [primary.steps[0]!],
  });
  expect(
    projectAcceptanceTests(model)
      .flows.slice(0, 2)
      .map(({ id, tier }) => [id, tier]),
  ).toEqual([
    ['sign-only', 'smoke'],
    ['payment', 'happy'],
  ]);
});
