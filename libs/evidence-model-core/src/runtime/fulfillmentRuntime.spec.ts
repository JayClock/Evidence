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
  const draft = runtime.exportStoryDraft('测试');
  expect(draft.steps[2]?.basedOn).toEqual(['fact-2']);
  assertValidDomainModel({ ...document, stories: [draft] });
});
