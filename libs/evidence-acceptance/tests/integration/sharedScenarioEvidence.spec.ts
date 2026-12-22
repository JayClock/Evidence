import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createAcceptanceModel } from '@evidence/api/testing';
import {
  buildAcceptancePlan,
  projectAcceptanceTests,
  validateAcceptancePlan,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import { beforeAll, expect, it } from 'vitest';
import { loadExample } from '../support/fulfillmentExamples.js';

const reader = fileURLToPath(
  new URL('../support/read-scenario-evidence.py', import.meta.url),
);
const field = 'total_amount_minor';
const amountPath = '$["total_amount_minor"]';
const pointer = '$.errors[0].pointer';
const flowIds = ['direct-order', 'order-from-quotation'] as const;
const forbiddenFlowId = (flowId: string) =>
  `${flowId}__neg__sign__input-forbidden-field-${field}`;
let procurement: string;

beforeAll(async () => {
  const fixture = await loadExample('commodity-rfp');
  procurement = JSON.stringify(
    buildAcceptancePlan(
      fixture.document,
      fixture.projection,
      undefined,
      fixture.deliveryPolicy,
    ),
  );
});

function readOffline(json: string, scenario: 'procurement' | 'async-payment') {
  const result = spawnSync(
    process.platform === 'win32' ? 'python' : 'python3',
    ['-I', '-S', reader, scenario],
    { input: json, encoding: 'utf8', timeout: 5_000 },
  );
  if (result.error) throw result.error;
  return result;
}

function flowOf(plan: AcceptancePlan, id: string) {
  const flow = plan.data.flows.find((item) => item.id === id);
  assert(flow, `Missing flow ${id}`);
  return flow;
}

function stepOf(flow: AcceptancePlan['data']['flows'][number], id: string) {
  const step = flow.steps.find(({ occurrenceId }) => occurrenceId === id);
  assert(step, `Missing occurrence ${id} in ${flow.id}`);
  return step;
}

function obligationsOf(
  plan: AcceptancePlan,
  flowId: string,
  occurrenceId: string,
) {
  return plan.data.obligations.filter(
    (item) => item.flowId === flowId && item.occurrenceId === occurrenceId,
  );
}

it('reads procurement inputs, raw amounts, navigation and rejection obligations from the same JSON offline', () => {
  const plan = validateAcceptancePlan(JSON.parse(procurement));
  const output = readOffline(procurement, 'procurement');
  expect(output.status, output.stderr).toBe(0);
  const evidence = flowIds.map((flowId) => {
    const flow = flowOf(plan, flowId);
    const occurrenceId = `${flowId}#sign`;
    const step = stepOf(flow, occurrenceId);
    const sign = flow.steps.indexOf(step);
    const { inputs, actingRoleRef, navigation, status, route } = step;
    const detail = stepOf(flow, `${flowId}#bill#discover`);
    const negative = flowOf(plan, forbiddenFlowId(flowId));
    const rejection = stepOf(negative, `${negative.id}#reject`);
    const amount = obligationsOf(plan, flowId, occurrenceId).find(
      ({ assertion }) => assertion.target === amountPath,
    );
    assert(amount, `Missing amount obligation for ${occurrenceId}`);
    return {
      flowId,
      prerequisites: flow.dependsOnFlows,
      prefix: flow.steps.slice(0, sign).map((step) => step.occurrenceId),
      request: { occurrenceId, inputs, actingRoleRef, navigation, status },
      operation: {
        operationId: route.operationId,
        method: route.method,
        path: route.path,
      },
      amount,
      example: plan.data.examples[step.exampleRef!]!.value,
      detail: {
        occurrenceId: detail.occurrenceId,
        navigation: detail.navigation,
        actingRoleRef: detail.actingRoleRef,
        status: detail.status,
        method: detail.route.method,
        path: detail.route.path,
      },
      rejection: {
        flowId: negative.id,
        derivation: negative.derivation,
        request: {
          occurrenceId: rejection.occurrenceId,
          inputs: rejection.inputs,
          status: rejection.status,
        },
        problem: Object.fromEntries(
          Object.entries(rejection.assertions).filter(([path]) =>
            ['$.type', '$.code', pointer].includes(path),
          ),
        ),
        obligations: obligationsOf(plan, negative.id, rejection.occurrenceId),
      },
    };
  });
  expect(JSON.parse(output.stdout)).toEqual({
    source: plan.source,
    scenarios: evidence,
  });
  const [direct, quoted] = evidence;
  assert(direct && quoted);
  expect(direct.prefix).toEqual([]);
  expect(direct.example).toMatchObject({
    ...direct.request.inputs,
    id: 'direct-order-sign',
    signed_at: '2026-07-05T12:00:00Z',
    total_amount_minor: 4500,
  });
  expect(quoted.example).toMatchObject({ total_amount_minor: 15000 });
  expect(direct.prerequisites).toEqual([]);
  expect(direct.request.inputs).toMatchObject({
    quantity: 3,
    unit_price_minor: 1500,
  });
  expect(quoted.prefix).toHaveLength(4);
  expect(quoted.request.navigation).toMatchObject({ kind: 'follow-hal' });
  expect(evidence.map(({ amount }) => amount.assertion.expected)).toEqual([
    4500, 15000,
  ]);
  expect(new Set(evidence.map(({ amount }) => amount.obligationId)).size).toBe(
    2,
  );
  for (const { request, operation, amount, detail, rejection } of evidence) {
    expect(request.status).toBe(201);
    expect(operation.method).toBe('POST');
    expect(request.inputs).not.toHaveProperty(field);
    expect(amount.origin).toMatchObject({
      ruleRef: 'rule.order-total',
      field: {
        name: field,
        reason: 'derived',
        meaning: expect.stringContaining('人民币分'),
      },
    });
    expect(detail).toMatchObject({
      method: 'GET',
      path: '/commodity-orders/{contractId}',
    });
    expect(rejection.request.status).toBe(422);
    expect(rejection.request.inputs).toHaveProperty(field);
    expect(rejection.problem).toMatchObject({
      '$.type': 'https://evidence.local/problems/input.forbiddenField',
      '$.code': 'input.forbiddenField',
      [pointer]: '/total_amount_minor',
    });
  }
});

it.each([
  ['forbidden request amount', 'derived amount must be omitted'],
  ['swapped negative source', 'negative case has the wrong source occurrence'],
  ['swapped example', 'missing or mismatched example'],
  ['legacy example table', 'Run evidence export'],
  [
    'missing detail occurrence',
    'Expected one direct-order#bill#discover, got 0',
  ],
  ['missing HAL action relation', 'missing HAL action relation'],
] as const)('rejects offline JSON with a %s', (control, diagnostic) => {
  const plan = validateAcceptancePlan(JSON.parse(procurement));
  const direct = flowOf(plan, flowIds[0]);
  const quoted = flowOf(plan, flowIds[1]);
  switch (control) {
    case 'forbidden request amount':
      stepOf(direct, `${direct.id}#sign`).inputs[field] = null;
      break;
    case 'swapped example':
      stepOf(direct, `${direct.id}#sign`).exampleRef = stepOf(
        quoted,
        `${quoted.id}#sign`,
      ).exampleRef;
      break;
    case 'legacy example table':
      Object.assign(plan.data, { exampleValues: {} });
      break;
    case 'swapped negative source': {
      const { derivation } = flowOf(plan, forbiddenFlowId(direct.id));
      assert(derivation);
      derivation.sourceFlowId = quoted.id;
      derivation.sourceStepRef = `${quoted.id}#sign`;
      break;
    }
    case 'missing detail occurrence':
      direct.steps = direct.steps.filter(
        ({ occurrenceId }) => occurrenceId !== `${direct.id}#bill#discover`,
      );
      break;
    case 'missing HAL action relation': {
      const { navigation } = stepOf(quoted, `${quoted.id}#sign`);
      assert(navigation.kind === 'follow-hal');
      const source = stepOf(quoted, navigation.fromStepRef);
      source.requiredLinkRels = source.requiredLinkRels.filter(
        (rel) => rel !== navigation.rel,
      );
      break;
    }
  }
  const result = readOffline(JSON.stringify(plan), 'procurement');
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(diagnostic);
  expect(result.stdout).toBe('');
});

it('keeps the whole problem when the plan declares no field pointer', () => {
  const plan = validateAcceptancePlan(JSON.parse(procurement));
  const negative = flowOf(plan, forbiddenFlowId(flowIds[0]));
  const rejection = stepOf(negative, `${negative.id}#reject`);
  delete rejection.assertions[pointer];
  plan.data.obligations = plan.data.obligations.filter(
    ({ flowId, occurrenceId, assertion }) =>
      flowId !== negative.id ||
      occurrenceId !== rejection.occurrenceId ||
      assertion.target !== pointer,
  );
  const result = readOffline(JSON.stringify(plan), 'procurement');
  expect(result.status, result.stderr).toBe(0);
  const receipt = JSON.parse(result.stdout).scenarios[0].rejection;
  expect(receipt.problem).toEqual({
    '$.type': 'https://evidence.local/problems/input.forbiddenField',
    '$.code': 'input.forbiddenField',
  });
  expect(receipt.request.status).toBe(422);
});

it('resolves the 202 polling and confirmation evidence and exposes missing completion data offline', () => {
  const model = createAcceptanceModel();
  const request = model.entities.find(
    ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
  );
  if (request?.category !== 'evidence')
    throw new Error('Missing async request fixture');
  request.asyncAcceptance = true;
  const json = JSON.stringify(
    buildAcceptancePlan(model, projectAcceptanceTests(model)),
  );
  const plan = validateAcceptancePlan(JSON.parse(json));
  const flow = flowOf(plan, 'payment');
  const accepted = flow.steps.find(({ status }) => status === 202);
  assert(accepted, 'Missing async submission');
  const { actingRoleRef, occurrenceId, status, asyncPoll } = accepted;
  const confirmation = stepOf(flow, 'payment#confirmed');
  const submission = { actingRoleRef, occurrenceId, status };
  const output = readOffline(json, 'async-payment');
  expect(output.status, output.stderr).toBe(0);
  expect(asyncPoll?.results).toMatchObject([
    { name: 'confirmation.payment', afterStepRef: confirmation.occurrenceId },
  ]);
  expect(JSON.parse(output.stdout)).toEqual({
    source: plan.source,
    scenarios: [
      {
        flowId: flow.id,
        submission,
        completion: {
          poll: asyncPoll,
          confirmations: [
            {
              occurrenceId: confirmation.occurrenceId,
              status: confirmation.status,
            },
          ],
          obligations: obligationsOf(plan, flow.id, occurrenceId).filter(
            ({ assertion }) => assertion.kind === 'poll',
          ),
        },
      },
    ],
  });
  delete accepted.asyncPoll;
  const missing = readOffline(JSON.stringify(plan), 'async-payment');
  expect(missing.status, missing.stderr).toBe(0);
  expect(JSON.parse(missing.stdout)).toEqual({
    source: plan.source,
    scenarios: [{ flowId: flow.id, submission, completion: null }],
  });
});
