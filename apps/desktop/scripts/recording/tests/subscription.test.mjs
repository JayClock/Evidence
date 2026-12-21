import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { journeyLinks, prepaidDeadline } from '../actions/subscription.mjs';
import { readAcceptancePlan, root } from '../runtime/workspace.mjs';

const workspace = path.join(root, 'examples/column-subscription');

test('a royalty request must use two distinct earlier payment confirmations', () => {
  const first = 'sub1#paid-1';
  const second = 'sub2#paid-1';
  const id = 'journey-monthly-royalty';
  const ref = 'monthly-author-royalty#request-royalty';
  const expected = { [ref]: [first, second] };
  const check = (dependencies, late = false) => {
    const source = { occurrenceId: second };
    const request = { occurrenceId: ref, dependencies };
    const steps = [
      { occurrenceId: first },
      ...(late ? [request, source] : [source, request]),
    ];
    return journeyLinks({ data: { flows: [{ id, steps }] } }, id, expected);
  };
  assert.deepEqual(check([first, second]).links, expected);
  assert.throws(() => check([first, first]), assert.AssertionError);
  assert.throws(() => check([first, second], true), assert.AssertionError);
});

test('the exported deadline rejection is a prepaid expectation only', async (t) => {
  const example = await mkdtemp(path.join(tmpdir(), 'recording-current-plan-'));
  t.after(() => rm(example, { recursive: true, force: true }));
  const legacy = JSON.parse(
    await readFile(
      path.join(workspace, '.evidence/acceptance/evidence-acceptance.json'),
      'utf8',
    ),
  );
  const dir = path.join(example, '.evidence/acceptance');
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, 'evidence-acceptance.json'),
    JSON.stringify({
      kind: legacy.kind,
      source: legacy.source,
      data: legacy.data,
    }),
  );
  const plan = await readAcceptancePlan(example);
  const result = prepaidDeadline(plan);
  assert.deepEqual(result.target, ['仅清单']);
  assert.equal(result.sourceFlowId, 'journey-subscribe-prepaid');
  assert.equal(result.expectedStatus, 409);
  assert.equal(result.expectedCode, 'state.conflict');
  const flow = plan.data.flows.find((f) => f.id === result.id);
  const step = flow.steps.at(-1);
  const check = (...flows) => prepaidDeadline({ data: { flows } });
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

test('recording rejects the old projection even when it contains flows', async (t) => {
  const example = await mkdtemp(path.join(tmpdir(), 'recording-plan-'));
  t.after(() => rm(example, { recursive: true, force: true }));
  const dir = path.join(example, '.evidence/acceptance');
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, 'evidence-acceptance.json'),
    JSON.stringify({
      projection: { flows: [{ id: 'old', steps: [0] }] },
      stepDefinitions: [{}],
    }),
  );
  await assert.rejects(
    readAcceptancePlan(example),
    /expected current AcceptancePlan/,
  );
});
