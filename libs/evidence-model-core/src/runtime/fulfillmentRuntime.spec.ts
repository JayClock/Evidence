import { expect, it } from 'vitest';
import {
  assertValidDomainModel,
  type RuleAST,
} from '@evidence-poc/evidence-schema';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import { createFulfillmentRuntime } from './fulfillmentRuntime.js';
const model = createProcurementModel();
const [sign, request, receipt] = createPaymentStory().steps;
const ports = {
  clock: () => sign!.asOf,
  idGenerator: (key: string, n: number) => `${key}-${n}`,
};
const command = {
  entityRef: sign!.workObjectRef,
  actingRoleRef: sign!.actorRef,
  callerInputs: { quantity: 2 },
  parentInstanceIds: [],
  injectedInstanceId: 'contract',
};
const rule = (
  kind: 'eligibility' | 'invariant' | 'precondition',
  expression: string,
): RuleAST => ({
  ...model.rules[0]!,
  id: `rule.${kind}`,
  kind,
  expression,
  bindings: { c: { ref: command.entityRef } },
  trigger: {
    event: kind === 'invariant' ? 'on_emit' : 'before_emit',
    subjectRef: command.entityRef,
  },
});
it('rejects unauthorized actors, injected fields, guards and invariant failures atomically', () => {
  const runtime = createFulfillmentRuntime(
    {
      ...model,
      rules: [
        ...model.rules,
        rule('eligibility', 'c.quantity > 0'),
        rule('precondition', 'c.quantity != 3'),
        rule('invariant', 'c.total_minor_units <= 300'),
      ],
    },
    ports,
  );
  for (const [change, status, code] of [
    [{ actingRoleRef: 'unknown' }, 403, 'role.forbidden'],
    [
      { callerInputs: { quantity: 2, total_minor_units: 1 } },
      422,
      'input.forbiddenField',
    ],
    [
      { callerInputs: { quantity: 2, signed_at: sign!.asOf } },
      422,
      'input.forbiddenField',
    ],
    [{ callerInputs: { quantity: 0 } }, 422, 'guard.rejected'],
    [{ callerInputs: { quantity: 3 } }, 409, 'guard.rejected'],
    [{ callerInputs: { quantity: 4 } }, 409, 'invariant.violated'],
  ] as const)
    expect(runtime.dispatch({ ...command, ...change })).toMatchObject({
      ok: false,
      status,
      code,
    });
  expect(runtime.instances()).toEqual([]);
  expect(runtime.dispatch(command)).toMatchObject({
    ok: true,
    instance: {
      values: { quantity: 2, total_minor_units: 200, signed_at: sign!.asOf },
    },
  });
});
it('isolates forks, processes deadline and receipt events, and exports replayable causal references', () => {
  const deadline: RuleAST = {
    ...model.rules[0]!,
    kind: 'breach',
    id: 'rule.timeout',
    expression: 'true',
    bindings: {},
    trigger: { event: 'on_deadline', subjectRef: request!.workObjectRef },
  };
  const document = { ...model, rules: [...model.rules, deadline] };
  const runtime = createFulfillmentRuntime(document, ports);
  runtime.dispatch(command);
  expect(
    runtime.dispatch({
      entityRef: request!.workObjectRef,
      actingRoleRef: request!.actorRef,
      callerInputs: { requested_minor_units: 200 },
      parentInstanceIds: ['contract'],
      injectedInstanceId: 'request',
    }),
  ).toMatchObject({ ok: true });
  const fork = runtime.fork();
  expect(fork.advanceClock(receipt!.asOf)).toMatchObject([
    { nextState: 'breached' },
  ]);
  expect(runtime.get('request')?.requestState).toBe('open');
  expect(runtime.affordancesOf('request', receipt!.actorRef)).toContainEqual(
    expect.objectContaining({ purpose: 'confirm', status: 'ready' }),
  );
  const result = runtime.dispatch({
    entityRef: receipt!.workObjectRef,
    actingRoleRef: receipt!.actorRef,
    callerInputs: { paid_minor_units: 200 },
    parentInstanceIds: ['request'],
  });
  expect(result).toMatchObject({
    ok: true,
    transitionedRequests: [{ nextState: 'completed' }],
  });
  expect(runtime.affordancesOf('request', receipt!.actorRef)).toContainEqual(
    expect.objectContaining({ purpose: 'confirm', status: 'blocked' }),
  );
  const repeat = {
    entityRef: request!.workObjectRef,
    actingRoleRef: request!.actorRef,
    callerInputs: { requested_minor_units: 200 },
    parentInstanceIds: ['contract'],
  };
  expect(runtime.dispatch(repeat)).toMatchObject({
    status: 409,
    code: 'state.conflict',
  });
  const independent = runtime.fork();
  independent.dispatch({ ...command, injectedInstanceId: 'second-contract' });
  expect(
    independent.dispatch({ ...repeat, parentInstanceIds: ['second-contract'] })
      .ok,
  ).toBe(true);
  const draft = runtime.exportStoryDraft('测试');
  expect(draft.steps[2]?.basedOn).toEqual(['fact-2']);
  assertValidDomainModel({ ...document, stories: [draft] });
});

it('requires a domain parent and receives service-owned values exclusively through its ports or test injection', () => {
  const document = createProcurementModel();
  const product = document.entities.find((e) => e.key === 'thing.product');
  if (product?.category !== 'participant') throw new Error('Missing product');
  product.lifecycle = 'creatable';
  const child = {
    ...product,
    id: 'variant',
    key: 'thing.variant',
    attributes: [
      {
        name: 'code',
        label: '商品编码',
        meaning: '继承商品编码',
        valueType: 'string' as const,
        required: true,
        source: {
          kind: 'domain-source' as const,
          entityRef: product.id,
          attribute: 'product_code',
        },
      },
    ],
  };
  document.entities.push(child);
  document.relationships.push({
    type: 'relationship',
    kind: 'references',
    id: 'variant-product',
    label: '所属商品',
    sourceRef: child.id,
    targetRef: product.id,
  });
  const runtime = createFulfillmentRuntime(document, {
    ...ports,
    resolveServiceValue: () => 'catalogue-code',
  });
  const emit = {
    entityRef: child.id,
    callerInputs: {},
    parentInstanceIds: ['product'],
  };
  expect(runtime.dispatch({ ...emit, parentInstanceIds: [] })).toMatchObject({
    status: 422,
  });
  expect(
    runtime.dispatch({
      entityRef: product.id,
      callerInputs: { product_code: 'catalogue-code' },
      parentInstanceIds: [],
      injectedInstanceId: 'product',
    }).ok,
  ).toBe(true);
  expect(
    runtime.dispatch({ ...emit, callerInputs: { code: 'override' } }),
  ).toMatchObject({ code: 'input.forbiddenField' });
  expect(
    runtime.dispatch({ ...emit, injectedServiceValues: { code: undefined } }),
  ).toMatchObject({ code: 'input.invalid' });
  expect(runtime.dispatch(emit)).toMatchObject({
    ok: true,
    instance: { values: { code: 'catalogue-code' } },
  });
  expect(
    runtime.dispatch({ ...emit, injectedServiceValues: { code: 'simulated' } }),
  ).toMatchObject({ ok: true, instance: { values: { code: 'simulated' } } });
});

it('opens the modeled remedy only at breach and closes a request through a foreign evidence role', () => {
  const document = createProcurementModel();
  const original = document.entities.find(
    (e) => e.id === request!.workObjectRef,
  )!;
  const remedy = { ...original, id: 'remedy', key: 'request.remedy' };
  const foreign = {
    ...document.entities.find((e) => e.id === receipt!.workObjectRef)!,
    id: 'foreign',
    key: 'confirmation.foreign',
    contextRef: 'foreign-context',
  };
  const socket = {
    type: 'entity',
    category: 'role',
    kind: 'evidence',
    key: 'role.receipt',
    id: 'socket',
    contextRef: model.rules[0]!.contextRef,
    name: 'Receipt',
    label: '回执',
  } as const;
  document.entities.push(remedy, foreign, socket);
  const edge = document.relationships[0]!;
  document.relationships.push(
    {
      ...edge,
      id: 'relation.remedy',
      sourceRef: remedy.id,
      targetRef: original.id,
      flowKind: 'breach_compensation',
    },
    {
      ...edge,
      id: 'relation.socket',
      sourceRef: original.id,
      targetRef: socket.id,
    },
    {
      ...edge,
      id: 'relation.plays',
      sourceRef: foreign.id,
      targetRef: socket.id,
      kind: 'plays_role',
    },
  );
  document.rules.push(
    {
      ...model.rules[0]!,
      id: 'rule.external',
      expression: 'receipt.paid_minor_units == 200',
      bindings: { receipt: { ref: socket.id } },
      trigger: {
        event: 'on_emit',
        subjectRef: foreign.id,
        requestRef: original.id,
      },
    },
    {
      ...model.rules[0]!,
      id: 'rule.timeout',
      kind: 'breach',
      expression: 'true',
      bindings: {},
      trigger: { event: 'on_deadline', subjectRef: original.id },
    },
  );
  const runtime = createFulfillmentRuntime(document, ports);
  runtime.dispatch(command);
  expect(
    runtime.dispatch({
      entityRef: original.id,
      actingRoleRef: request!.actorRef,
      parentInstanceIds: ['contract'],
      callerInputs: { requested_minor_units: 200 },
      injectedInstanceId: 'req',
    }).ok,
  ).toBe(true);
  const fork = runtime.fork();
  const remedyOf = () =>
    fork
      .affordancesOf('req', request!.actorRef)
      .find((a) => a.purpose === 'compensate');
  expect(remedyOf()?.status).toBe('blocked');
  fork.advanceClock(receipt!.asOf);
  expect(remedyOf()?.status).toBe('ready');
  expect(
    runtime.dispatch({
      entityRef: foreign.id,
      actingRoleRef: receipt!.actorRef,
      parentInstanceIds: ['req'],
      callerInputs: { paid_minor_units: 200 },
    }),
  ).toMatchObject({
    ok: true,
    transitionedRequests: [
      { nextState: 'completed', ruleRef: 'rule.external' },
    ],
  });
});

it('orders derivations even when a missing value would give a valid CEL fallback', () => {
  const document = createProcurementModel(),
    contract = document.entities.find((e) => e.id === command.entityRef)!;
  const doubled = {
    ...model.rules[1]!,
    id: 'rule.double',
    target: { entityRef: contract.id, attribute: 'doubled' },
    expression:
      'has(contract.total_minor_units) ? contract.total_minor_units * 2 : 0',
  };
  contract.attributes!.push({
    name: 'doubled',
    label: '两倍',
    meaning: '总额的两倍',
    valueType: 'int',
    derivedByRuleRef: doubled.id,
  });
  document.rules.unshift(doubled);
  expect(
    createFulfillmentRuntime(document, ports).dispatch(command),
  ).toMatchObject({ ok: true, instance: { values: { doubled: 400 } } });
});
