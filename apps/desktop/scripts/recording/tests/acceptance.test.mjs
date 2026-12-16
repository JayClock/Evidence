import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import {
  desktopOrder,
  negativeFlow,
  purchaseResult,
  withService,
} from '../runtime/acceptance.mjs';

const target = 'http://127.0.0.1:8080';
function signing() {
  const step = {
    flow: 'direct-order',
    name: 'direct-order#sign',
    tier: 'smoke',
    method: 'POST',
    url: target + '/commodity-orders',
    status: 201,
    expectedStatus: 201,
    passed: true,
    skipped: false,
    errored: false,
    assertions: [
      {
        path: 'jsonpath.$["total_amount_minor"]',
        expected: 4500,
        actual: 4500,
        passed: true,
      },
    ],
  };
  const suite = {
    targetUrl: target,
    selectedFlowCount: 1,
    passed: true,
    steps: [step],
  };
  return {
    report: { passed: true, targetUrl: target, suites: [suite] },
    suite,
    step,
  };
}
const parse = (report) =>
  purchaseResult(report, target, 'direct-order', 'smoke');

test('require a unique case with the correct source, step, rule and field', () => {
  const flow = {
    id: 'renamed',
    tier: 'derived_negative',
    derivation: {
      sourceFlowId: 'direct-order',
      sourceStepRef: 'direct-order#sign',
      rule: 'input.forbidden_field',
      distinguishingKey: 'total_amount_minor',
    },
  };
  assert.equal(negativeFlow([flow]), flow.id);
  assert.throws(() => negativeFlow([flow, flow]));
  for (const key of Object.keys(flow.derivation))
    assert.throws(() =>
      negativeFlow([
        { ...flow, derivation: { ...flow.derivation, [key]: 'other' } },
      ]),
    );
});

test('reject pending, empty, duplicated, skipped, failed and misattributed CLI evidence', () => {
  assert.equal(parse(signing().report).total, 4500);
  for (const mutate of [
    ({ report }) => (report.pending = true),
    ({ report }) => (report.passed = false),
    ({ suite }) => (suite.selectedFlowCount = 0),
    ({ suite }) => (suite.selectedFlowCount = 2),
    ({ suite }) => (suite.steps = []),
    ({ suite, step }) => suite.steps.push(step),
    ({ step }) => (step.skipped = true),
    ({ step }) => (step.errored = true),
    ({ step }) => (step.passed = false),
    ({ step }) => (step.flow = 'other'),
    ({ step }) => (step.url = 'http://stub.evidence.invalid/commodity-orders'),
    ({ step }) => (step.driftIssues = ['drift']),
    ({ step }) => (step.assertions[0].expected = 3),
    ({ step }) => (step.assertions[0].actual = 3),
  ]) {
    const sample = signing();
    mutate(sample);
    assert.throws(() => parse(sample.report), String(mutate));
  }
});

test('close the dedicated loopback service on failure', async () => {
  const server = createServer();
  await assert.rejects(
    withService(server, async (target) => {
      assert.equal(new URL(target).hostname, '127.0.0.1');
      throw new Error('abort case');
    }),
    /abort case/,
  );
  assert.equal(server.listening, false);
});

test('a displayed result without an actual request cannot prove a desktop backend run', async () => {
  await assert.rejects(
    desktopOrder(201, async () => ({ status: 201, total: 4500 })),
    /Unexpected order requests/,
  );
});
