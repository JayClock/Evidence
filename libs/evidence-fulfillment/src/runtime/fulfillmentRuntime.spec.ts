import { expect, it, vi } from 'vitest';
import { assertValidDomainModel } from '@evidence/model-core';
import type { RuleAST } from '@evidence/schema';
import {
  createCapabilityModel,
  createPaymentStory,
  createProcurementModel,
  fixtureRuleOfKind,
} from '@evidence/model-core/testing';
import type { CapabilityProvider } from './types.js';
import { createFulfillmentRuntime } from './fulfillmentRuntime.js';
const model = createProcurementModel();
const completion = fixtureRuleOfKind(model.rules[0], 'completion');
const derivation = fixtureRuleOfKind(model.rules[1], 'derivation');
const [sign, request, receipt] = createPaymentStory().steps;
const expiredAt = request!.values.expired_at as string;
const requestInputs = { requested_minor_units: 200, expired_at: expiredAt };
const afterDeadline = new Date(Date.parse(expiredAt) + 1).toISOString();
const ports = {
  clock: () => sign!.asOf!,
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
  ...completion,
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

it('generates receipt identity before guards and derivations and rejects caller IDs', () => {
  const document = createProcurementModel();
  const entity = document.entities.find(({ id }) => id === command.entityRef)!;
  entity.attributes!.push({
    name: 'id',
    label: '主键',
    meaning: '合同实例标识',
    valueType: 'id',
    required: false,
  });
  document.rules.push(rule('precondition', 'c.id == "server-contract"'));
  const derived = document.rules.find(
    ({ id }) => id === 'rule.contract-total',
  )!;
  derived.expression = `contract.id == 'server-contract' ? (${derived.expression}) : 0`;
  const idGenerator = vi.fn(() => 'server-contract');
  const runtime = createFulfillmentRuntime(document, { ...ports, idGenerator });
  const create = { ...command, injectedInstanceId: undefined };
  expect(
    runtime.dispatch({ ...create, callerInputs: { quantity: 2, id: 'hack' } }),
  ).toMatchObject({ status: 422, code: 'input.forbiddenField' });
  expect(idGenerator).not.toHaveBeenCalled();
  expect(runtime.instances()).toEqual([]);
  expect(runtime.dispatch(create)).toMatchObject({
    status: 201,
    instance: {
      instanceId: 'server-contract',
      values: { id: 'server-contract', total_minor_units: 200 },
    },
  });
  expect(runtime.dispatch(create)).toMatchObject({
    status: 409,
    code: 'state.conflict',
  });
  expect(runtime.instances()).toHaveLength(1);
});

// Regression for a2f76b455.
it.each([1, 2, 4])(
  'allows one singleton request per contract across %i direct dispatch chains',
  (count) => {
    const runtime = createFulfillmentRuntime(model, ports);
    const requestCommand = {
      entityRef: request!.workObjectRef,
      actingRoleRef: request!.actorRef,
      callerInputs: requestInputs,
    };
    expect(
      runtime.dispatch({ ...requestCommand, parentInstanceIds: [] }),
    ).toMatchObject({ status: 422 });
    for (let i = 0; i < count; i++) {
      const id = `contract-${i}`;
      expect(runtime.dispatch({ ...command, injectedInstanceId: id }).ok).toBe(
        true,
      );
      const next = { ...requestCommand, parentInstanceIds: [id] };
      expect(runtime.dispatch(next)).toMatchObject({
        ok: true,
        instance: { parentRefs: [id] },
      });
      expect(runtime.dispatch(next)).toMatchObject({
        status: 409,
        code: 'state.conflict',
      });
    }
    const all = runtime.instances();
    expect(all).toHaveLength(count * 2);
    const fork = runtime.fork();
    for (const ref of [
      command.entityRef,
      requestCommand.entityRef,
      'unknown',
    ]) {
      const expected = all.filter(({ entityRef }) => entityRef === ref);
      const selected = runtime.instances(ref);
      expect(selected).toEqual(expected);
      if (selected[0]) Reflect.set(selected[0].values, 'temporary', true);
      expect(runtime.instances(ref)).toEqual(expected);
      expect(fork.instances(ref)).toEqual(expected);
    }
  },
);
it('distinguishes deadline, verified incident and unrelated events and retains simultaneous breach matches', () => {
  const document = structuredClone(model);
  const requestRef = request!.workObjectRef;
  const receiptRef = receipt!.workObjectRef;
  document.entities
    .find(({ id }) => id === receiptRef)!
    .attributes!.push({
      name: 'no_show',
      label: '缺席核实结果',
      meaning: '核实后是否确认为缺席',
      valueType: 'bool',
      required: true,
    });
  const verification = {
    ...completion,
    kind: 'breach',
    id: 'rule.no-show',
    trigger: { event: 'on_emit', subjectRef: receiptRef, requestRef },
    bindings: { verification: { ref: receiptRef } },
    expression: 'verification.no_show',
  } satisfies RuleAST;
  const deadline = {
    ...verification,
    id: 'rule.timeout',
    trigger: { event: 'on_deadline', subjectRef: requestRef },
    bindings: {},
    expression: 'true',
  } satisfies RuleAST;
  document.rules.push(
    verification,
    {
      ...verification,
      id: 'rule.verified-no-show',
      expression: 'verification.no_show == true',
    },
    deadline,
  );
  const runtime = createFulfillmentRuntime(document, ports);
  runtime.dispatch(command);
  runtime.dispatch({
    entityRef: requestRef,
    actingRoleRef: request!.actorRef,
    callerInputs: requestInputs,
    parentInstanceIds: ['contract'],
    injectedInstanceId: 'request',
  });
  expect(runtime.advanceClock(expiredAt)).toEqual([]);
  expect(runtime.lastDecision('request', verification.id)).toBeUndefined();
  const elapsed = runtime.fork();
  expect(elapsed.advanceClock(afterDeadline)).toMatchObject([
    {
      previousState: 'open',
      nextState: 'breached',
      matchedRuleRefs: [deadline.id],
    },
  ]);
  const verify = {
    entityRef: receiptRef,
    actingRoleRef: receipt!.actorRef,
    callerInputs: { paid_minor_units: 200 },
    parentInstanceIds: ['request'],
    asOf: receipt!.asOf,
  };
  expect(
    elapsed.dispatch({
      ...verify,
      asOf: afterDeadline,
      callerInputs: { ...verify.callerInputs, no_show: true },
    }),
  ).toMatchObject({ status: 409 });
  expect(runtime.fork().dispatch(verify)).toMatchObject({ status: 422 });
  expect(
    runtime.fork().dispatch({
      ...verify,
      callerInputs: { ...verify.callerInputs, no_show: false },
    }),
  ).toMatchObject({ transitionedRequests: [{ nextState: 'completed' }] });
  const result = runtime.dispatch({
    ...verify,
    callerInputs: { ...verify.callerInputs, no_show: true },
  });
  expect(result).toMatchObject({
    transitionedRequests: [
      {
        nextState: 'breached',
        matchedRuleRefs: [
          verification.id,
          completion.id,
          'rule.verified-no-show',
        ].sort(),
      },
    ],
  });
  expect(result.ok && result.transitionedRequests).toHaveLength(1);
  expect(runtime.get('request')?.requestState).toBe('breached');
});

it('evaluates only explicit clock predicates at the exact deadline', () => {
  if (!request) throw new Error('Missing payment request');
  const requestRef = request.workObjectRef;
  const timeout = (id: string, expression: string): RuleAST => ({
    ...completion,
    id,
    kind: 'breach',
    trigger: { event: 'on_deadline', subjectRef: requestRef },
    bindings: { now: { type: 'timestamp' }, task: { ref: requestRef } },
    expression,
  });
  const rules = [
    ...model.rules,
    timeout('inclusive', 'now >= task.expired_at'),
    timeout('strict', 'now > task.expired_at'),
    timeout('unused-clock', 'true'),
  ];
  const runtime = createFulfillmentRuntime({ ...model, rules }, ports);
  runtime.dispatch(command);
  runtime.dispatch({
    entityRef: requestRef,
    actingRoleRef: request.actorRef,
    callerInputs: requestInputs,
    parentInstanceIds: ['contract'],
    injectedInstanceId: 'request',
  });
  const later = runtime.fork();
  expect(runtime.advanceClock(expiredAt)).toMatchObject([
    { nextState: 'breached', matchedRuleRefs: ['inclusive'] },
  ]);
  expect(runtime.lastDecision('request', 'strict')?.value).toBe(false);
  expect(runtime.lastDecision('request', 'unused-clock')).toBeUndefined();
  expect(later.advanceClock(afterDeadline)).toMatchObject([
    { matchedRuleRefs: ['inclusive', 'strict', 'unused-clock'] },
  ]);
});

it('isolates forks, processes deadline and receipt events, and exports replayable causal references', () => {
  const deadline: RuleAST = {
    ...completion,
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
      callerInputs: requestInputs,
      parentInstanceIds: ['contract'],
      injectedInstanceId: 'request',
    }),
  ).toMatchObject({ ok: true });
  const fork = runtime.fork();
  expect(runtime.get('request')?.values).toMatchObject({
    started_at: sign!.asOf,
    expired_at: expiredAt,
  });
  expect(fork.advanceClock(receipt!.asOf!)).toEqual([]);
  expect(fork.get('request')?.requestState).toBe('open');
  expect(fork.advanceClock(expiredAt)).toEqual([]);
  expect(fork.advanceClock(afterDeadline)).toMatchObject([
    { nextState: 'breached', ruleRef: deadline.id },
  ]);
  expect(runtime.get('request')?.requestState).toBe('open');
  for (const offset of [-1, 0, 1]) {
    const asOf = new Date(Date.parse(expiredAt) + offset).toISOString();
    const trial = runtime.fork();
    trial.advanceClock(asOf);
    expect(runtime.affordancesOf('request', receipt!.actorRef, asOf)).toEqual(
      trial.affordancesOf('request', receipt!.actorRef, asOf),
    );
    expect(runtime.get('request')?.requestState).toBe('open');
    expect(runtime.lastDecision('request', deadline.id)).toBeUndefined();
  }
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
    callerInputs: requestInputs,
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
  expect(draft.kind).toBe('primary');
  expect(draft.steps).toHaveLength(3);
  expect(draft.steps[2]?.basedOn).toEqual(['fact-2']);
  expect(independent.exportStoryDraft('继续履约').kind).toBe('primary');
  assertValidDomainModel({ ...document, stories: [draft] });
});

it.each([1, 3, 7])(
  'queries detached descendants of %i branching contracts in insertion order',
  (count) => {
    const runtime = createFulfillmentRuntime(model, ports);
    for (let i = 0; i < count; i++) {
      expect(
        runtime.dispatch({
          ...command,
          parentInstanceIds: i ? [`contract-${i - 1}`] : [],
          injectedInstanceId: `contract-${i}`,
        }).ok,
      ).toBe(true);
      expect(
        runtime.dispatch({
          entityRef: request!.workObjectRef,
          actingRoleRef: request!.actorRef,
          callerInputs: requestInputs,
          parentInstanceIds: [`contract-${i}`],
          injectedInstanceId: `request-${i}`,
        }).ok,
      ).toBe(true);
    }
    const fork = runtime.fork();
    expect(
      fork.dispatch({
        ...command,
        parentInstanceIds: ['contract-0'],
        injectedInstanceId: 'fork-only',
      }).ok,
    ).toBe(true);
    for (const session of [runtime, fork]) {
      for (const id of [
        'missing',
        ...runtime.instances(command.entityRef).map((fact) => fact.instanceId),
      ]) {
        for (const entityRef of [command.entityRef, request!.workObjectRef]) {
          const expected = session
            .instances(entityRef)
            .filter((fact) =>
              session
                .ancestors(fact.instanceId)
                .some((parent) => parent.instanceId === id),
            );
          const found = session.descendants!(id, entityRef);
          expect(found).toEqual(expected);
          if (found[0]) Reflect.set(found[0].values, 'detached', true);
          expect(session.descendants!(id, entityRef)).toEqual(expected);
        }
      }
    }
  },
);

it('finds exactly the reverse ancestry relation for every four-fact DAG in insertion order', () => {
  const names = ['a', 'b', 'c', 'd'];
  for (let edges = 0; edges < 64; edges++) {
    const runtime = createFulfillmentRuntime(model, ports);
    let bit = 1;
    for (const [i, id] of names.entries()) {
      const parentInstanceIds = names.slice(0, i).filter(() => {
        const include = (edges & bit) !== 0;
        bit <<= 1;
        return include;
      });
      expect(
        runtime.dispatch({
          ...command,
          injectedInstanceId: id,
          parentInstanceIds,
        }).ok,
      ).toBe(true);
    }
    for (const id of names) {
      const reachable = names.filter((target) =>
        runtime.ancestors(target).some(({ instanceId }) => instanceId === id),
      );
      expect(
        runtime.descendants!(id, command.entityRef).map(
          ({ instanceId }) => instanceId,
        ),
      ).toEqual(reachable);
    }
  }
});

// Regression for dea73cc76. Receipt decisions are indexed by the causal request instance.
it.each([2, 3, 5])(
  'only completes the addressed request among %i parallel chains',
  (size) => {
    const original = createFulfillmentRuntime(model, ports);
    const cases = Array.from({ length: size }, (_, i) => ({
      contractId: `contract-${i}`,
      requestId: `request-${i}`,
    }));
    for (const { contractId, requestId } of cases) {
      expect(
        original.dispatch({ ...command, injectedInstanceId: contractId }).ok,
      ).toBe(true);
      expect(
        original.dispatch({
          entityRef: request!.workObjectRef,
          actingRoleRef: request!.actorRef,
          callerInputs: requestInputs,
          parentInstanceIds: [contractId],
          injectedInstanceId: requestId,
        }).ok,
      ).toBe(true);
    }
    for (const addressed of cases) {
      const trial = original.fork();
      expect(
        trial.dispatch({
          entityRef: receipt!.workObjectRef,
          actingRoleRef: receipt!.actorRef,
          callerInputs: { paid_minor_units: 200 },
          parentInstanceIds: [addressed.requestId],
          asOf: sign!.asOf,
        }),
      ).toMatchObject({
        ok: true,
        transitionedRequests: [
          { requestInstanceId: addressed.requestId, nextState: 'completed' },
        ],
      });
      for (const { requestId } of cases) {
        expect(trial.get(requestId)?.requestState).toBe(
          requestId === addressed.requestId ? 'completed' : 'open',
        );
        expect(original.get(requestId)?.requestState).toBe('open');
      }
    }
  },
);

it.each([false, true])(
  'resolves receipts across a shadowed contract with direct ancestry: %s',
  (direct) => {
    const runtime = createFulfillmentRuntime(model, ports);
    expect(runtime.dispatch(command).ok).toBe(true);
    expect(
      runtime.dispatch({
        ...command,
        injectedInstanceId: 'renewed-contract',
        parentInstanceIds: ['contract'],
      }).ok,
    ).toBe(true);
    expect(
      runtime.dispatch({
        entityRef: request!.workObjectRef,
        actingRoleRef: request!.actorRef,
        callerInputs: requestInputs,
        parentInstanceIds: ['renewed-contract'],
        injectedInstanceId: 'renewed-request',
      }).ok,
    ).toBe(true);
    expect(
      runtime.dispatch({
        entityRef: receipt!.workObjectRef,
        actingRoleRef: receipt!.actorRef,
        callerInputs: { paid_minor_units: 200 },
        parentInstanceIds: direct
          ? ['renewed-request', 'contract']
          : ['renewed-request'],
        injectedInstanceId: 'receipt',
      }).ok,
    ).toBe(true);
    const inspect = {
      ...model.rules[0]!,
      bindings: {
        payments: { ref: request!.workObjectRef, cardinality: 'many' },
        confirmations: { ref: receipt!.workObjectRef, cardinality: 'many' },
      },
    } satisfies RuleAST;
    const received = runtime.get('receipt')!.values;
    const payment = runtime.get('renewed-request')!.values;
    expect(
      runtime.ruleInputs('contract', inspect, afterDeadline).bindings,
    ).toEqual({
      payments: [],
      confirmations: direct ? [received] : [],
    });
    expect(
      runtime.ruleInputs('renewed-contract', inspect, afterDeadline).bindings,
    ).toEqual({
      payments: [payment],
      confirmations: [received],
    });
    expect(
      runtime.ancestors('receipt').map(({ instanceId }) => instanceId),
    ).toEqual(['contract', 'renewed-contract', 'renewed-request']);
  },
);

it('inherits and chains evidence fields from the nearest contract without accepting overrides', () => {
  const document = createProcurementModel();
  const contractRef = sign!.workObjectRef;
  const requestRef = request!.workObjectRef;
  const confirmationRef = receipt!.workObjectRef;
  const inherited = (name: string, entityRef: string, attribute: string) => ({
    name,
    label: name,
    meaning: name,
    valueType: 'int' as const,
    required: true,
    source: { kind: 'reference' as const, entityRef, attribute },
  });
  document.entities
    .find(({ id }) => id === requestRef)!
    .attributes!.push(
      inherited('agreed_amount', contractRef, 'total_minor_units'),
    );
  document.entities
    .find(({ id }) => id === confirmationRef)!
    .attributes!.push(inherited('agreed_amount', requestRef, 'agreed_amount'));
  const runtime = createFulfillmentRuntime(document, ports);
  const requested = {
    entityRef: requestRef,
    actingRoleRef: request!.actorRef,
    callerInputs: requestInputs,
    parentInstanceIds: ['renewal'],
    injectedInstanceId: 'request',
  };
  expect(
    runtime.dispatch({ ...requested, parentInstanceIds: [] }),
  ).toMatchObject({
    status: 422,
    code: 'input.invalid',
    message: expect.stringContaining(
      `缺少上游引用【${contractRef}.total_minor_units】`,
    ),
  });
  expect(runtime.dispatch(command).ok).toBe(true);
  expect(
    runtime.dispatch({
      ...command,
      callerInputs: { quantity: 3 },
      parentInstanceIds: ['contract'],
      injectedInstanceId: 'renewal',
    }).ok,
  ).toBe(true);
  expect(
    runtime.dispatch({
      ...requested,
      callerInputs: { ...requestInputs, agreed_amount: 200 },
    }),
  ).toMatchObject({ status: 422, code: 'input.forbiddenField' });
  expect(runtime.dispatch(requested)).toMatchObject({
    ok: true,
    instance: { values: { agreed_amount: 300 } },
  });
  expect(
    runtime.dispatch({
      entityRef: confirmationRef,
      actingRoleRef: receipt!.actorRef,
      callerInputs: { paid_minor_units: 200 },
      parentInstanceIds: ['request'],
    }),
  ).toMatchObject({ ok: true, instance: { values: { agreed_amount: 300 } } });
});

it('seeds domain facts outside the clock and reads their attributes in business dispatch', () => {
  const document = createProcurementModel();
  const product = document.entities.find((e) => e.key === 'thing.product')!;
  const sign = createPaymentStory().steps[0]!;
  const contract = document.entities.find((e) => e.id === sign.workObjectRef)!;
  contract.attributes!.push({
    name: 'catalogue_code',
    label: '商品编码',
    meaning: '引用商品的编码',
    valueType: 'string',
    required: true,
    source: {
      kind: 'reference',
      entityRef: product.id,
      attribute: 'product_code',
    },
  });
  const runtime = createFulfillmentRuntime(document, ports);
  expect(
    runtime.dispatch({
      entityRef: product.id,
      callerInputs: {},
      parentInstanceIds: [],
    }),
  ).toMatchObject({ status: 422, code: 'input.invalid' });
  runtime.advanceClock('2027-01-01T00:00:00Z');
  const values = { product_code: 'catalogue-code' };
  runtime.seedDomainFact({
    instanceId: 'product',
    entityRef: product.id,
    values,
    parentRefs: [],
  });
  values.product_code = 'changed';
  expect(runtime.get('product')).not.toHaveProperty('emittedAt');
  expect(runtime.clock()).toBe('2027-01-01T00:00:00Z');
  const fork = runtime.fork();
  expect(
    fork.dispatch({
      entityRef: contract.id,
      actingRoleRef: sign.actorRef,
      asOf: sign.asOf,
      callerInputs: { quantity: 2 },
      parentInstanceIds: ['product'],
    }),
  ).toMatchObject({
    ok: true,
    instance: { values: { catalogue_code: 'catalogue-code' } },
  });
  expect(fork.exportStoryDraft('测试').fixtures).toEqual([
    {
      id: 'seed-1',
      workObjectRef: product.id,
      values: { product_code: 'catalogue-code' },
      dependsOn: [],
    },
  ]);
});

it('opens the modeled remedy only at breach and closes a request through a foreign evidence role', () => {
  const document = createProcurementModel();
  const original = document.entities.find(
    (e) => e.id === request!.workObjectRef,
  )!;
  const remedy = { ...original, id: 'remedy', key: 'request.remedy' };
  const refusalRemedy = {
    ...original,
    id: 'remedy-refused',
    key: 'request.remedy-refused',
  };
  const ambiguousRemedy = {
    ...original,
    id: 'remedy-ambiguous',
    key: 'request.remedy-ambiguous',
  };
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
  document.entities.push(
    remedy,
    refusalRemedy,
    ambiguousRemedy,
    foreign,
    socket,
  );
  const edge = document.relationships[0]!;
  document.relationships.push(
    {
      ...edge,
      id: 'relation.remedy',
      sourceRef: remedy.id,
      targetRef: original.id,
      flowKind: 'breach_compensation',
      breachRuleRef: 'rule.timeout',
    },
    {
      ...edge,
      id: 'relation.refusal-remedy',
      sourceRef: refusalRemedy.id,
      targetRef: original.id,
      flowKind: 'breach_compensation',
      breachRuleRef: 'rule.refused',
    },
    {
      ...edge,
      id: 'relation.ambiguous-remedy',
      sourceRef: ambiguousRemedy.id,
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
      ...completion,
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
      ...completion,
      id: 'rule.timeout',
      kind: 'breach',
      expression: 'true',
      bindings: {},
      trigger: { event: 'on_deadline', subjectRef: original.id },
    },
    {
      ...completion,
      id: 'rule.refused',
      kind: 'breach',
      bindings: { receipt: { ref: socket.id } },
      expression: 'receipt.paid_minor_units == 0',
      trigger: {
        event: 'on_emit',
        subjectRef: foreign.id,
        requestRef: original.id,
      },
    },
  );
  const runtime = createFulfillmentRuntime(document, ports);
  runtime.dispatch(command);
  expect(
    runtime.dispatch({
      entityRef: original.id,
      actingRoleRef: request!.actorRef,
      parentInstanceIds: ['contract'],
      callerInputs: requestInputs,
      injectedInstanceId: 'req',
    }).ok,
  ).toBe(true);
  const fork = runtime.fork();
  const remedies = (trial: typeof runtime) =>
    trial
      .affordancesOf('req', request!.actorRef)
      .filter(({ purpose }) => purpose === 'compensate');
  expect(remedies(fork).every(({ status }) => status === 'blocked')).toBe(true);
  fork.advanceClock(afterDeadline);
  const ready = (trial: typeof runtime) =>
    remedies(trial)
      .filter(({ status }) => status === 'ready')
      .map(({ entityRef }) => entityRef);
  expect(ready(fork)).toEqual([remedy.id]);
  for (const [entity, reason] of [
    [refusalRemedy, 'rule.refused'],
    [ambiguousRemedy, 'Ambiguous remedy'],
  ] as const)
    expect(
      fork.dispatch({
        entityRef: entity.id,
        actingRoleRef: request!.actorRef,
        parentInstanceIds: ['req'],
        callerInputs: requestInputs,
      }),
    ).toMatchObject({ status: 409, message: expect.stringContaining(reason) });
  const refused = runtime.fork();
  expect(
    refused.dispatch({
      entityRef: foreign.id,
      actingRoleRef: receipt!.actorRef,
      parentInstanceIds: ['req'],
      callerInputs: { paid_minor_units: 0 },
    }),
  ).toMatchObject({
    transitionedRequests: [{ nextState: 'breached', ruleRef: 'rule.refused' }],
  });
  expect(ready(refused)).toEqual([refusalRemedy.id]);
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
    ...derivation,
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
    required: false,
    derivedByRuleRef: doubled.id,
  });
  document.rules.unshift(doubled);
  expect(
    createFulfillmentRuntime(document, ports).dispatch(command),
  ).toMatchObject({ ok: true, instance: { values: { doubled: 400 } } });
});

it('groups bound fields, validates provider results before guards, and persists only successful commands', () => {
  const document = createCapabilityModel();
  document.rules.push(rule('eligibility', 'c.quantity > 0'));
  const invoke = vi.fn(() => ({
    ok: true as const,
    outputs: { units: 2, reference: 'price-a' },
  }));
  const runtime = createFulfillmentRuntime(document, {
    ...ports,
    capabilities: { 'role.pricing': { invoke } },
  });
  expect(runtime.dispatch(command)).toMatchObject({
    status: 422,
    code: 'input.forbiddenField',
  });
  const emit = { ...command, callerInputs: {} };
  for (const [result, status, code] of [
    [{ ok: true, outputs: { units: 1 } }, 502, 'capability.contractViolation'],
    [
      { ok: true, outputs: { units: 'wrong', reference: 'ref' } },
      502,
      'capability.contractViolation',
    ],
    [{ ok: false, errorCode: 'UNKNOWN' }, 502, 'capability.contractViolation'],
    [{ ok: false, errorCode: 'PRICE_EXPIRED' }, 409, 'capability.rejected'],
    [
      { ok: false, errorCode: 'UNSUPPORTED_QUANTITY' },
      422,
      'capability.rejected',
    ],
    [
      { ok: true, outputs: { units: 0, reference: 'ref' } },
      422,
      'guard.rejected',
    ],
  ] as const)
    expect(
      runtime.dispatch({
        ...emit,
        injectedCapabilityResults: { 'role.pricing.assess': result },
      }),
    ).toMatchObject({ status, code });
  expect(runtime.instances()).toEqual([]);
  expect(invoke).not.toHaveBeenCalled();
  expect(
    createFulfillmentRuntime(document, ports).dispatch(emit),
  ).toMatchObject({ status: 503, code: 'capability.missingProvider' });
  expect(runtime.dispatch(emit)).toMatchObject({
    ok: true,
    instance: {
      values: { quantity: 2, assessment: 'price-a', total_minor_units: 200 },
    },
  });
  expect(invoke).toHaveBeenCalledTimes(1);
  expect(invoke).toHaveBeenCalledWith(
    expect.objectContaining({
      operation: 'assess',
      inputs: { signed_at: sign!.asOf },
      idempotencyKey: expect.any(String),
    }),
  );
});

// Regression for b993d21ec.
it.each(['route-a', 'route-b', 'route-c'])(
  'preserves capability failures and retries for instance %s',
  (id) => {
    const document = createCapabilityModel();
    const role = document.entities.find((e) => e.key === 'role.pricing');
    if (role?.category !== 'role') throw new Error('Missing pricing contract');
    const operation = role.capabilities![0]!;
    operation.inputs.push({
      ...operation.inputs[0]!,
      name: 'price_date',
      valueType: 'date',
    });
    const invoke = vi.fn<CapabilityProvider['invoke']>();
    invoke
      .mockReturnValueOnce({ ok: false, errorCode: 'UNAVAILABLE' })
      .mockReturnValue({
        ok: true,
        outputs: { units: 2, reference: 'price-a' },
      });
    const adapters = { ...ports, capabilities: { invoke } };
    const emit = { ...command, callerInputs: {}, injectedInstanceId: id };
    expect(
      createFulfillmentRuntime(document, adapters).dispatch(emit),
    ).toMatchObject({
      status: 422,
      code: 'input.invalid',
    });
    expect(invoke).not.toHaveBeenCalled();
    const runtime = createFulfillmentRuntime(createCapabilityModel(), adapters);
    expect(runtime.dispatch(emit)).toMatchObject({
      status: 503,
      capabilityRef: { retryable: true },
    });
    expect(runtime.dispatch(emit)).toMatchObject({ ok: true });
    expect(invoke.mock.calls[1]![0].idempotencyKey).toEqual(
      invoke.mock.calls[0]![0].idempotencyKey,
    );
    expect(runtime.dispatch(emit)).toMatchObject({
      status: 409,
      code: 'state.conflict',
    });
    expect(invoke).toHaveBeenCalledTimes(2);
  },
);

it.each(['', '.', '..'])(
  'rejects reserved instance ID %j before invoking a capability',
  (id) => {
    const invoke = vi.fn<CapabilityProvider['invoke']>();
    const runtime = createFulfillmentRuntime(createCapabilityModel(), {
      ...ports,
      capabilities: { invoke },
    });
    expect(
      runtime.dispatch({
        ...command,
        callerInputs: {},
        injectedInstanceId: id,
      }),
    ).toMatchObject({
      status: 409,
      code: 'state.conflict',
    });
    expect(invoke).not.toHaveBeenCalled();
    expect(runtime.instances()).toEqual([]);
  },
);

it('preserves the first receipt of an ID if a capability dispatches another command', () => {
  const values = { units: 2, reference: 'inner' };
  const emit = { ...command, callerInputs: {} };
  const runtime = createFulfillmentRuntime(createCapabilityModel(), {
    ...ports,
    capabilities: {
      invoke() {
        expect(
          runtime.dispatch({
            ...emit,
            injectedCapabilityResults: {
              'role.pricing.assess': { ok: true, outputs: values },
            },
          }),
        ).toMatchObject({ ok: true });
        return { ok: true, outputs: { ...values, reference: 'outer' } };
      },
    },
  });
  expect(runtime.dispatch(emit)).toMatchObject({
    status: 409,
    code: 'state.conflict',
  });
  expect(runtime.instances()).toMatchObject([
    { instanceId: command.injectedInstanceId, values: { assessment: 'inner' } },
  ]);
});
