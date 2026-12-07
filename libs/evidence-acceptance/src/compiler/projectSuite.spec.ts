import { describe, expect, it } from 'vitest';
import { executeOperator } from '@evidence-poc/evidence-model-core';
import { projectAcceptanceTests } from './projectSuite.js';
import { parseSuite, suiteVersion } from '../suite/schema.js';
import { renderAcceptanceSuite } from '../renderers/suiteRenderer.js';
import { buildDeliveryRoutes } from '@evidence-poc/evidence-api/delivery';
import {
  brunoRequestPath,
  renderBruno,
} from '../renderers/bruno/brunoRenderer.js';
import {
  createAcceptanceModel,
  EXAMPLE_AS_OF,
} from '@evidence-poc/evidence-api/testing';

const getStep = (
  model: ReturnType<typeof createAcceptanceModel>,
  entity = '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
) => model.stories[0]!.steps.find((step) => step.workObjectRef === entity)!;

describe('native story acceptance projection', () => {
  it('reports the canonical step ref for a binding gap and compiles an independently selected story', () => {
    const model = createAcceptanceModel();
    const main = model.stories[0]!;
    model.stories.push({ ...main, id: 'sign-only', steps: [main.steps[0]!] });
    const routes = buildDeliveryRoutes(model).filter(
      (route) => route.purpose !== 'request',
    );
    expect(() => projectAcceptanceTests(model, routes)).toThrow(
      'ACCEPTANCE_INVALID: payment#requested: requires exactly one modeled command route',
    );
    expect(
      projectAcceptanceTests(model, routes, 'sign-only').flows[0]!.steps,
    ).toHaveLength(1);
  });
  it('carries optional model tags through Bruno flow metadata', () => {
    const model = createAcceptanceModel();
    model.stories[0]!.tags = ['dod', 'payment'];
    const projection = projectAcceptanceTests(model);
    expect(projection.flows[0]?.tags).toEqual(['dod', 'payment']);
    expect(renderBruno(projection)['00-smoke/flow-001/folder.bru']).toContain(
      '    dod\n    payment',
    );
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
      projection.flows.map(({ id, tier, parentFlowId }) => [
        id,
        tier,
        parentFlowId,
      ]),
    ).toEqual([
      ['sign-only', 'smoke', undefined],
      ['payment', 'happy', undefined],
      ['a-fork', 'happy', 'payment'],
    ]);
    model.stories.reverse();
    expect(renderAcceptanceSuite(project(), { bruno: false })).toEqual(
      renderAcceptanceSuite(projection, { bruno: false }),
    );
    const parse = (flows: typeof projection.flows) =>
      parseSuite(
        JSON.stringify({
          version: suiteVersion,
          projection: { ...projection, flows },
        }),
      );
    const [smoke, parent, child] = projection.flows;
    const parsed = parse(projection.flows);
    const repeated = parsed.flows.map(({ steps }) => steps[0]);
    const key = repeated[0]!.responseSchemaRef!;
    expect(parsed.responseSchemas?.[key]).toEqual(expect.any(Object));
    for (const step of repeated) {
      expect(step).toMatchObject({
        responseSchemaRef: key,
        route: { operationId: expect.any(String) },
      });
      expect(step).not.toHaveProperty('responseSchema');
    }
    const missing = structuredClone(projection.flows);
    missing[0]!.steps[0]!.responseSchemaRef = 'missing';
    expect(() => parse(missing)).toThrow("Unknown response schema 'missing'");
    expect(parsed.stages[0]).toEqual({
      tier: 'smoke',
      bailOnFailure: true,
    });
    expect(() => parse([parent!, smoke!])).toThrow(
      'Invalid acceptance tier order',
    );
    expect(() => parse([smoke!, child!, parent!])).toThrow(
      "Parent flow 'payment' must precede 'a-fork'",
    );
    expect(() => parse([smoke!, child!])).toThrow(
      "Parent flow 'payment' must precede 'a-fork'",
    );
    expect(() => parse([smoke!, smoke!])).toThrow(
      'Duplicate acceptance flow ID',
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
        forkedFrom: { storyId: 'payment', stepId: 'signed' },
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
    expect(project().flows.map(({ id, tier }) => [id, tier])).toEqual(order);
    model.stories.reverse();
    expect(project().flows.map(({ id, tier }) => [id, tier])).toEqual(order);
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
      'request',
      'confirm',
    ]);
    expect(steps[2]!.assertions['$["total_amount"]']).toBe(500);
    expect(steps[2]!.inputs).not.toHaveProperty('total_amount');
    expect(steps[2]!.inputs).not.toHaveProperty('confirmed_at');
    expect(steps[2]!.inputs).toEqual({});
    expect(steps[2]).toMatchObject({
      generatedId: 'confirmation-001',
      assertions: { '$["id"]': 'confirmation-001' },
    });
    expect(steps.every(({ inputs }) => !Object.hasOwn(inputs, 'id'))).toBe(
      true,
    );
    expect(Object.values(steps[1]!.captures)).toContain('$.id');
    expect(steps[2]!.parameters.paymentRequestId).toBeDefined();
    expect(model).toEqual(before);
    expect(projectAcceptanceTests(model)).toEqual(projection);
  });
  it('projects a delegated callback without giving it the request action', () => {
    const model = createAcceptanceModel();
    const confirmation = model.entities.find(
      ({ id }) => id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    );
    if (
      confirmation?.category !== 'evidence' ||
      confirmation.contextRef === undefined
    )
      throw new Error('Missing confirmation or context');
    const roleRef = '91bd5913-eb02-59f1-a771-53f2e45951c4';
    model.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'third_party',
      id: roleRef,
      key: 'role.gateway',
      name: 'Payment notifier',
      label: '支付通知方',
      contextRef: confirmation.contextRef,
    });
    confirmation.callbackRoleRefs = [roleRef];
    getStep(model).actorRef = roleRef;

    const projection = projectAcceptanceTests(model);
    expect(projection.flows[0]!.steps[2]).toMatchObject({
      actingRoleRef: roleRef,
      status: 201,
      route: {
        purpose: 'confirm',
        itemPath: '/payment-confirmations/{paymentConfirmationId}',
      },
    });
    const filename = brunoRequestPath(
      '00-smoke/flow-001',
      2,
      projection.flows[0]!.steps[2]!.ref,
    );
    expect(renderBruno(projection)[filename]).toContain(
      `x-evidence-role: ${roleRef}`,
    );

    getStep(model, '186b3e07-8be8-5cea-ad93-f899c416d066').actorRef = roleRef;
    expect(() => projectAcceptanceTests(model)).toThrow(
      'cannot call route.request.186b3e07-8be8-5cea-ad93-f899c416d066',
    );
  });
  it('selects and binds a compensation command from the breached request example', () => {
    let model = createAcceptanceModel();
    const asOf = '2026-04-02T10:00:00Z';
    const expiredAt = '2026-04-04T10:00:00Z';
    const requestId = '186b3e07-8be8-5cea-ad93-f899c416d066';
    model = structuredClone(
      executeOperator(
        model,
        {
          operator: 'record_breach_outcome',
          input: {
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
              kind: 'compensation_pair',
              request: {
                key: 'request.penalty',
                name: 'Penalty',
                label: '违约金',
                deadlineMeaning: '索赔后两天内支付',
                responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
              },
              confirmation: {
                key: 'confirmation.penalty',
                name: 'Payment Confirmation',
                label: '确认到账',
                responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
              },
            },
          },
        },
        { source: 'ui' },
      ).document,
    );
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
    expect(claim).toMatchObject({
      asOf,
      assertions: { '$["started_at"]': asOf, '$["expired_at"]': expiredAt },
    });
    const bruno = renderBruno(projection);
    expect(
      bruno[
        brunoRequestPath(
          '10-happy-path/flow-001',
          steps.indexOf(claim),
          claim.ref,
        )
      ],
    ).toContain('x-evidence-asof: {{asOf_2}}');
    expect(bruno['environments/test.bru']).toContain(`asOf_2: ${asOf}`);
    branch.steps[0]!.basedOn = ['payment#signed'];
    expect(() => projectAcceptanceTests(model)).toThrow(
      'requires one breach branch',
    );
  });
  it('replays a rule counterexample with the same positive prefix and verifies the exact rule', () => {
    const model = createAcceptanceModel();
    const step = model.stories[0]!.steps[1]!;
    const rule = {
      type: 'rule' as const,
      id: 'rule.minimum-quantity',
      kind: 'eligibility' as const,
      label: '最小订购量',
      description: '数量必须大于零',
      contextRef: model.stories[0]!.primaryContextRef,
      trigger: {
        event: 'before_emit' as const,
        subjectRef: step.workObjectRef,
      },
      bindings: { request: { ref: step.workObjectRef } },
      expression: 'request.quantity > 0',
      resultType: 'bool' as const,
      counterexamples: [
        {
          id: 'zero',
          title: '拒绝零数量',
          storyId: 'payment',
          atStepId: step.id,
          expectedStatus: 422,
          inputs: { quantity: 0 },
        },
      ],
    };
    model.rules.push(rule);
    const projection = projectAcceptanceTests(model);
    const example = projection.flows.find(
      ({ origin }) => origin === 'rule_counterexample',
    )!;
    expect(example.steps.map(({ status }) => status)).toEqual([201, 422]);
    expect(example.steps.at(-1)?.assertions).toMatchObject({
      '$.code': 'guard.rejected',
      '$.failedRuleRef': rule.id,
    });
    rule.counterexamples[0]!.inputs.quantity = 1;
    expect(() => projectAcceptanceTests(model)).toThrow(
      'runtime accepted the counterexample',
    );
    rule.counterexamples[0]!.atStepId = 'renamed';
    expect(() => projectAcceptanceTests(model)).toThrow(
      'unknown counterexample target',
    );
  });
  it('does not turn documentation-only examples into executable tests', () => {
    const model = createAcceptanceModel();
    model.stories = [];
    expect(() => projectAcceptanceTests(model)).toThrow('no domain stories');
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
        Object.assign(getStep(model).values, { total_amount: 501 }),
      'disagrees',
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
    expect(() => projectAcceptanceTests(model)).toThrow(message);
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
    expect(() => projectAcceptanceTests(model)).toThrow('found 2');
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
    expect(Object.values(steps[1]!.captures)).toContain('$.reference');
  });
  it('refuses template injection in literal example data', () => {
    const projection = projectAcceptanceTests(createAcceptanceModel());
    projection.flows[0]!.steps[0]!.inputs['id'] = '${{env.host}}';
    expect(() => renderBruno(projection)).toThrow('TEST_TEMPLATE_UNSUPPORTED');
  });
  it('keeps independent flows and capture namespaces separate', () => {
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
        .filter(({ origin }) => origin === 'authored')
        .map((flow) => flow.steps.length)
        .sort(),
    ).toEqual([1, 3]);
    const files = Object.keys(renderBruno(projection));
    expect(files).toContain('00-smoke/flow-001/folder.bru');
    expect(files).toContain('10-happy-path/flow-001/folder.bru');
  });
});

it('selects proposal signing from example causality and captures business-named URI parameters', () => {
  const model = createAcceptanceModel();
  model.relationships.find(
    (edge) =>
      edge.sourceRef === '0d26abae-2c9c-5122-a989-fc0c6f98f345' &&
      edge.targetRef === '453022f2-8c60-5ac9-aec0-e31038c1d46d',
  )!.sourceCardinality = { min: 0, max: 'many' };
  for (const step of model.stories[0]!.steps) step.sequence += 2;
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
    model.stories[0]!.steps.push({
      id: label,
      sequence: parent ? 2 : 1,
      workObjectRef: entityRef,
      actorRef: role,
      activity: parent ? '报价' : '询价',
      asOf: EXAMPLE_AS_OF,
      basedOn: parent ? [parent] : [],
      values: {
        id: label,
        started_at: EXAMPLE_AS_OF,
        expired_at: '2026-04-01T10:00:00Z',
      },
    });
  }
  getStep(model, '99473381-f84a-57cd-a9e8-8d41c8866698').basedOn = ['offered'];
  const projection = projectAcceptanceTests(model);
  const steps = projection.flows[0]!.steps;
  expect(steps.map((step) => step.route.purpose)).toEqual([
    'open',
    'propose',
    'sign',
    'request',
    'confirm',
  ]);
  expect(steps[2]!.route.path).toBe('/quotations/{quotationId}/agreements');
  expect(Object.keys(steps[2]!.parameters)).toEqual(['quotationId']);
  expect(
    renderBruno(projection)[
      brunoRequestPath('00-smoke/flow-001', 2, steps[2]!.ref)
    ],
  ).toContain('Missing ev:sign-agreement target');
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
  const [sign, submitted, confirm] = smoke.steps;
  expect(sign).toMatchObject({
    status: 201,
    requiresLocation: true,
    requiredLinkRels: ['self', 'curies'],
  });
  expect(submitted).toMatchObject({
    status: 202,
    requiresLocation: true,
    navigation: {
      kind: 'follow-hal',
      fromStepRef: 'payment#signed',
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
