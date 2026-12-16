import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { journeyLinks, prepaidDeadline } from '../actions/subscription.mjs';
import { root } from '../runtime/workspace.mjs';

const file = path.join(
  root,
  'examples/column-subscription/.evidence/acceptance/evidence-acceptance.json',
);

test('a royalty request must use two distinct earlier payment confirmations', () => {
  const first = 'sub1#paid-1';
  const second = 'sub2#paid-1';
  const id = 'journey-monthly-royalty';
  const ref = 'monthly-author-royalty#request-royalty';
  const expected = { [ref]: [first, second] };
  const check = (dependencies, steps = [0, 1, 2]) =>
    journeyLinks(
      {
        projection: { flows: [{ id, steps }] },
        stepDefinitions: [
          { ref: first },
          { ref: second },
          { ref, dependencies },
        ],
      },
      id,
      expected,
    );
  assert.deepEqual(check([first, second]).links, expected);
  assert.throws(() => check([first, first]), assert.AssertionError);
  assert.throws(() => check([first, second], [0, 2, 1]), assert.AssertionError);
});

test('the exported deadline rejection is a prepaid expectation only', async () => {
  const report = JSON.parse(await readFile(file, 'utf8'));
  const result = prepaidDeadline(report);
  assert.deepEqual(result.target, ['仅清单']);
  assert.equal(result.sourceFlowId, 'journey-subscribe-prepaid');
  assert.equal(result.expectedStatus, 409);
  assert.equal(result.expectedCode, 'state.conflict');
  const flow = report.projection.flows.find((f) => f.id === result.id);
  const step = report.stepDefinitions[flow.steps.at(-1)];
  const check = (...flows) =>
    prepaidDeadline({
      projection: { flows },
      stepDefinitions: report.stepDefinitions,
    });
  assert.throws(() => check(), /single exported/);
  assert.throws(() => check(flow, flow), /single exported/);
  assert.throws(
    () =>
      check({
        ...flow,
        derivation: {
          ...flow.derivation,
          sourceFlowId: 'journey-subscribe-third-party',
        },
      }),
    assert.AssertionError,
  );
  step.assertions['$.code'] = 'other';
  assert.throws(() => check(flow), assert.AssertionError);
  step.assertions['$.code'] = 'state.conflict';
  step.dependencies = [
    'subscribe-core/@payment-proof-slot/third-party-pay#transfer',
  ];
  assert.throws(() => check(flow), assert.AssertionError);
});
