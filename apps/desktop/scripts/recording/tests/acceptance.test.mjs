import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withPaymentServer } from '../../../../../libs/evidence-acceptance/tests/support/paymentServer.mjs';
import {
  freightEndpoints,
  negativeFlow,
  observedConfirmation,
  paymentResult,
} from '../runtime/acceptance.mjs';

const target = 'http://127.0.0.1:8080';
const procurement = 'http://127.0.0.1:8081';
const sourcing = 'http://127.0.0.1:8082';

function payment({ split = false } = {}) {
  const agreement = '/agreements/created-agreement';
  const request = '/payment-requests/created-request';
  const tier = split ? 'happy' : 'smoke';
  const agreementOrigin = split ? procurement : target;
  const sequence = [
    ...(split
      ? [
          ['negotiation#opened', 'POST', sourcing + '/inquiries'],
          [
            'negotiation#offered',
            'POST',
            sourcing + '/inquiries/created-inquiry/quotations',
          ],
        ]
      : []),
    [
      'payment#signed',
      'POST',
      (split ? sourcing + '/quotations/created-quote' : target) + '/agreements',
    ],
    ['payment#requested#discover', 'GET', agreementOrigin + agreement],
    ['payment#requested', 'POST', agreementOrigin + agreement + '/payments'],
    ['payment#confirmed#discover', 'GET', agreementOrigin + request],
    ['payment#confirmed', 'POST', agreementOrigin + request + '/confirmation'],
  ];
  const steps = sequence.map(([name, method, url]) => {
    const status = method === 'POST' ? 201 : 200;
    return {
      name,
      method,
      url,
      status,
      expectedStatus: status,
      flow: 'payment',
      tier,
      passed: true,
      skipped: false,
      errored: false,
      assertions: [],
    };
  });
  const confirm = steps.at(-1);
  confirm.assertions.push({
    path: 'jsonpath.$["total_amount"]',
    expected: 500,
    actual: 500,
    passed: true,
  });
  const calls = steps.map(({ method, url }) => ({
    method,
    path: new URL(url).pathname,
  }));
  const suite = {
    targetUrl: target,
    selectedFlowCount: 1,
    passed: true,
    steps,
  };
  const report = { passed: true, targetUrl: target, suites: [suite] };
  return {
    calls,
    report,
    suite,
    confirm,
    steps,
    check: () =>
      paymentResult(
        report,
        target,
        'payment',
        tier,
        calls,
        split ? { sourcing, procurement } : undefined,
      ),
  };
}

test('require a unique case with the correct source, step, rule and field', () => {
  const flow = {
    id: 'renamed',
    tier: 'derived_negative',
    derivation: {
      sourceFlowId: 'payment',
      sourceStepRef: 'payment#confirmed',
      rule: 'input.forbidden_field',
      distinguishingKey: 'total_amount',
    },
  };
  assert.equal(negativeFlow([flow]), flow.id);
  assert.throws(
    () => negativeFlow([flow, flow]),
    /one forbidden payment total/,
  );
  for (const key of Object.keys(flow.derivation))
    assert.throws(() =>
      negativeFlow([
        { ...flow, derivation: { ...flow.derivation, [key]: 'other' } },
      ]),
    );
});

test('reject pending, empty, skipped, drifted and misattributed CLI evidence', () => {
  assert.equal(payment().check().total, 500);
  for (const mutate of [
    ({ report }) => (report.pending = true),
    ({ report }) => (report.passed = false),
    ({ suite }) => (suite.selectedFlowCount = 2),
    ({ suite }) => (suite.steps = []),
    ({ steps, confirm }) => steps.push(confirm),
    ({ confirm }) => (confirm.skipped = true),
    ({ confirm }) => (confirm.errored = true),
    ({ confirm }) => (confirm.passed = false),
    ({ confirm }) => (confirm.flow = 'other'),
    ({ confirm }) =>
      (confirm.url =
        'http://stub.evidence.invalid/payment-requests/r/confirmation'),
    ({ confirm }) => (confirm.driftIssues = ['drift']),
    ({ confirm }) => (confirm.assertions[0].expected = 3),
    ({ confirm }) => (confirm.assertions[0].actual = 3),
    ({ calls }) => calls.splice(0),
  ]) {
    const fixture = payment();
    mutate(fixture);
    assert.throws(fixture.check, String(mutate));
  }
});

test('split payment must follow the request from the other service and preserve its ID', () => {
  const fixture = payment({ split: true });
  assert.equal(fixture.check().steps, 7);
  fixture.calls.reverse();
  assert.throws(fixture.check, /match the loopback requests/);
  fixture.calls.reverse();
  fixture.steps.at(-2).url = procurement + '/payment-requests/unrelated';
  fixture.calls.at(-2).path = '/payment-requests/unrelated';
  assert.throws(fixture.check, (error) => {
    assert.equal(error.code, 'ERR_ASSERTION');
    assert.equal(error.actual[2].path, '/payment-requests/unrelated');
    assert.equal(error.expected[2].path, '/payment-requests/created-request');
    return true;
  });
  fixture.steps.at(-2).url = procurement + '/payment-requests/created-request';
  fixture.calls.at(-2).path = '/payment-requests/created-request';
  fixture.steps.find(({ name }) => name === 'payment#signed').url =
    procurement + '/quotations/created-quote/agreements';
  assert.throws(fixture.check, {
    code: 'ERR_ASSERTION',
    actual: procurement,
    expected: sourcing,
  });
});

test('record only observed confirmation responses and close the service after failure', async () => {
  let endpoint;
  const responses = [];
  const path = '/payment-requests/missing/confirmation';
  await assert.rejects(
    withPaymentServer(
      'none',
      async (target) => {
        endpoint = target;
        assert.throws(
          () => observedConfirmation(responses, 201),
          /Unexpected confirmation requests/,
        );
        await fetch(target + path, { method: 'POST', body: '{}' });
        observedConfirmation(responses, 404);
        assert.throws(
          () => observedConfirmation(responses, 201),
          /Unexpected confirmation requests/,
        );
        throw new Error('abort case');
      },
      {
        change(call, status) {
          responses.push({ ...call, status });
        },
      },
    ),
    /abort case/,
  );
  await assert.rejects(fetch(endpoint + path));
});

test('freight endpoints require two explicit loopback origins', () => {
  const env = {
    EVIDENCE_DEMO_UPSTREAM_URL: sourcing,
    EVIDENCE_DEMO_SETTLEMENT_URL: procurement,
  };
  assert.deepEqual(freightEndpoints(env), {
    upstream: sourcing,
    target: procurement,
  });
  for (const value of [
    undefined,
    procurement,
    'https://example.org',
    sourcing + '/path',
    'file:///tmp/workspace',
  ]) {
    assert.throws(() =>
      freightEndpoints({ ...env, EVIDENCE_DEMO_UPSTREAM_URL: value }),
    );
  }
});
