import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  paymentProfiles,
  withPaymentServer,
} from '../../../../../libs/evidence-acceptance/tests/support/paymentServer.mjs';
import { copyFixture, readAcceptancePlan, root } from './workspace.mjs';
import { isolatedEnvironment } from './desktop.mjs';

const exec = promisify(execFile);

async function cli(
  { workspace, signal },
  args,
  profiles,
  { timeout = 30000, heapMiB } = {},
) {
  const env = isolatedEnvironment(path.dirname(workspace));
  if (profiles)
    env.EVIDENCE_ACCEPTANCE_AUTH_PROFILES = JSON.stringify(profiles);
  const { stdout, stderr } = await exec(
    process.execPath,
    [
      ...(heapMiB ? ['--max-old-space-size=' + heapMiB] : []),
      path.join(root, 'apps/cli/dist/cli.js'),
      ...args,
      '--workspace',
      workspace,
    ],
    {
      env,
      cwd: path.dirname(workspace),
      signal,
      maxBuffer: 12 * 1024 * 1024,
      timeout,
    },
  );
  if (stderr) console.error(stderr);
  return stdout;
}

export async function exportFixture(d) {
  await cli(d, ['export']);
  await verifyExport(d);
}

export async function verifyExport(d, options) {
  try {
    await cli(d, ['export', '--verify'], undefined, options);
  } catch (error) {
    d.signal?.throwIfAborted();
    const stderr = error.stderr?.trim();
    const differences = stderr?.match(/^(?:MISSING|MODIFIED|EXTRA):.*$/gm);
    const reason = error.killed
      ? 'CLI verification timed out'
      : differences?.join('\n') ||
        stderr ||
        error.stdout?.trim() ||
        error.message;
    throw new Error('Delivery export verification failed: ' + reason, {
      cause: error,
    });
  }
}

export async function configurePayment(workspace) {
  await writeFile(
    path.join(workspace, '.evidence/config.json'),
    JSON.stringify({ delivery: { auth: { scheme: 'header' } } }),
  );
}

const confirmationPath = /^\/payment-requests\/[^/]+\/confirmation$/;

export function observedConfirmation(calls, expectedStatus) {
  const confirmations = calls.filter(
    ({ method, path }) => method === 'POST' && confirmationPath.test(path),
  );
  assert.deepEqual(
    confirmations.map(({ status }) => status),
    [expectedStatus],
    'Unexpected confirmation requests at the selected payment service',
  );
}

function unique(values, message) {
  assert.equal(values.length, 1, message);
  return values[0];
}

export function negativeFlow(flows) {
  return unique(
    flows.filter(
      ({ tier, derivation }) =>
        tier === 'derived_negative' &&
        derivation?.sourceFlowId === 'payment' &&
        derivation.sourceStepRef === 'payment#confirmed' &&
        derivation.rule === 'input.forbidden_field' &&
        derivation.distinguishingKey === 'total_amount',
    ),
    'Expected one forbidden payment total case',
  ).id;
}

function checkedSteps(report, target, flow, tier) {
  assert.equal(report.passed, true);
  assert.notEqual(report.pending, true);
  assert.equal(report.targetUrl, target);
  const suite = unique(report.suites, 'Expected one suite');
  assert.equal(suite.targetUrl, target);
  assert.equal(suite.selectedFlowCount, 1);
  assert.equal(suite.passed, true);
  assert(suite.steps.length, 'Empty suite');
  for (const step of suite.steps) {
    assert.equal(step.flow, flow);
    assert.equal(step.tier, tier);
    assert(
      step.passed === true &&
        step.skipped === false &&
        step.errored === false &&
        !step.driftIssues?.length,
      'Failed, skipped or drifted step: ' + step.name,
    );
    assert(step.assertions.every((a) => a.passed === true));
  }
  return suite.steps;
}

function checkValue(step, key, value) {
  const assertion = unique(
    step.assertions.filter((item) => item.path === 'jsonpath.$' + key),
    'Expected one assertion for ' + key,
  );
  assert.equal(assertion.expected, value);
  assert.equal(assertion.actual, value);
  return assertion.actual;
}

export function paymentResult(report, target, flow, tier, calls, services) {
  const steps = checkedSteps(report, target, flow, tier);
  const negative = tier === 'derived_negative';
  const step = unique(
    steps.filter(
      (item) =>
        item.name === (negative ? flow + '#reject' : 'payment#confirmed'),
    ),
    'Expected one confirmation step',
  );
  const confirmation = new URL(step.url);
  assert.match(confirmation.pathname, confirmationPath);
  const request = confirmation.pathname.slice(0, -'/confirmation'.length);
  assert.equal(step.method, 'POST');
  assert.equal(step.status, negative ? 422 : 201);
  assert.equal(step.expectedStatus, step.status);

  const signed = unique(
    steps.filter((item) => item.name === 'payment#signed'),
    'Expected one signed agreement',
  );
  const requested = unique(
    steps.filter((item) => item.name === 'payment#requested'),
    'Expected one payment request',
  );
  const requestLink = new URL(requested.url);
  assert.match(requestLink.pathname, /^\/agreements\/[^/]+\/payments$/);
  const agreement = requestLink.pathname.slice(0, -'/payments'.length);
  const signedUrl = new URL(signed.url);
  const posts = steps.filter(({ method }) => method === 'POST');
  assert.deepEqual(posts.slice(-3), [signed, requested, step]);
  if (services) {
    assert.equal(signedUrl.origin, services.sourcing);
    assert.match(signedUrl.pathname, /^\/quotations\/[^/]+\/agreements$/);
    assert.equal(requestLink.origin, services.procurement);
    assert.equal(confirmation.origin, services.procurement);
    assert.deepEqual(
      new Set(steps.map(({ url }) => new URL(url).origin)),
      new Set([services.sourcing, services.procurement]),
    );
    assert.deepEqual(
      posts.slice(0, -3).map(({ name }) => name),
      ['negotiation#opened', 'negotiation#offered'],
    );
  } else {
    assert.equal(signedUrl.pathname, '/agreements');
    assert(steps.every(({ url }) => new URL(url).origin === target));
    assert.equal(posts.length, 3);
  }
  const observed = calls.filter(({ method }) => method !== 'HEAD');
  assert.deepEqual(
    observed,
    steps.map(({ method, url }) => ({
      method,
      path: new URL(url).pathname,
    })),
    'CLI report must match the loopback requests',
  );
  assert.deepEqual(observed.slice(-4), [
    { method: 'GET', path: agreement },
    { method: 'POST', path: requestLink.pathname },
    { method: 'GET', path: request },
    { method: 'POST', path: confirmation.pathname },
  ]);

  return {
    flow,
    steps: steps.length,
    status: step.status,
    ...(negative
      ? {
          code: checkValue(step, '.code', 'input.forbiddenField'),
          pointer: checkValue(step, '.errors[0].pointer', '/total_amount'),
        }
      : { total: checkValue(step, '["total_amount"]', 500) }),
  };
}

async function runCase(d, target, flow, tier, extra, profiles, validate) {
  const stdout = await cli(
    d,
    [
      'test',
      '--target',
      target,
      '--filter',
      flow,
      '--tier',
      tier,
      '--json',
      ...extra,
    ],
    profiles,
  );
  return {
    target: [extra.includes('--stub-map') ? '混合' : '真实服务'],
    endpoint: target,
    ...validate(JSON.parse(stdout)),
    reportDigest: createHash('sha256').update(stdout).digest('hex'),
  };
}

async function splitPaymentWorkspace(temp) {
  const parent = path.join(temp, 'split-payment');
  await mkdir(parent);
  const workspace = await copyFixture(parent, 'procurement');
  const model = path.join(workspace, '.evidence/model');
  const read = async (file) =>
    JSON.parse(await readFile(path.join(model, file), 'utf8'));
  const write = (file, data) =>
    writeFile(path.join(model, file), JSON.stringify(data));
  const paymentFile = 'stories/story--payment.json';
  const relationFile =
    'relationships/relation--proposal-quotation-rfp-inquiry.json';
  const [payment, relation, sourcing, inquirer, quoter] = await Promise.all([
    read(paymentFile),
    read(relationFile),
    read('entities/context-pre-contract--sourcing.json'),
    read('entities/role-party--inquirer.json'),
    read('entities/role-party--quoter.json'),
  ]);
  const [signed, requested] = payment.steps;
  const expiry = requested.values.expired_at;
  const steps = [
    {
      id: 'opened',
      actorRef: inquirer.id,
      workObjectRef: relation.targetRef,
      basedOn: [],
      sequence: 1,
    },
    {
      id: 'offered',
      actorRef: quoter.id,
      workObjectRef: relation.sourceRef,
      basedOn: ['opened'],
      sequence: 2,
    },
  ].map((step) => ({
    ...step,
    activity: step.id,
    asOf: signed.asOf,
    values: { id: step.id, expired_at: expiry },
    expect: { '$.started_at': signed.asOf, '$.expired_at': expiry },
  }));
  payment.prerequisites = [{ storyId: 'negotiation' }];
  signed.actorRef = inquirer.id;
  signed.targetActorRef = quoter.id;
  signed.basedOn = ['negotiation#offered'];
  relation.sourceCardinality = { min: 0, max: 'many' };
  await Promise.all([
    write(paymentFile, payment),
    write(relationFile, relation),
    write('stories/story--negotiation.json', {
      type: 'story',
      id: 'negotiation',
      kind: 'primary',
      title: 'negotiation',
      primaryContextRef: sourcing.id,
      steps,
    }),
    configurePayment(workspace),
  ]);
  return {
    workspace,
    sourcingContext: sourcing.id,
    procurementContext: payment.primaryContextRef,
  };
}

export async function paymentChecks(d) {
  const { data } = await readAcceptancePlan(d.workspace);
  const profiles = paymentProfiles();
  for (const [flow, tier] of [
    ['payment', 'smoke'],
    [negativeFlow(data.flows), 'derived_negative'],
  ]) {
    await d.check('CLI · ' + flow, () =>
      withPaymentServer(
        'none',
        (target, { calls }) =>
          runCase(d, target, flow, tier, [], profiles, (report) =>
            paymentResult(report, target, flow, tier, calls),
          ),
        { strictAuth: true },
      ),
    );
  }
  await d.check('CLI · 跨服务付款', async () => {
    const { workspace, sourcingContext, procurementContext } =
      await splitPaymentWorkspace(d.temp);
    const scoped = { ...d, workspace };
    await exportFixture(scoped);
    return withPaymentServer(
      'none',
      (_gateway, services) => {
        const { sourcing, procurement, calls } = services;
        const routing = [
          '--scope',
          procurementContext,
          '--stub-map',
          JSON.stringify({ [sourcingContext]: sourcing }),
        ];
        return runCase(
          scoped,
          procurement,
          'payment',
          'happy',
          routing,
          profiles,
          (report) =>
            paymentResult(
              report,
              procurement,
              'payment',
              'happy',
              calls,
              services,
            ),
        );
      },
      { split: true, strictAuth: true },
    );
  });
}

const settlementContext = '9f3d2feb-1bfc-565e-b476-fe3ab2c1ab0f';
const upstreamContexts = [
  'b2b61a5c-8988-595a-8ce7-9a393eb19e48',
  'ecd39f3c-6a46-51da-b5b3-598899394175',
];

export function freightEndpoints(env = process.env) {
  const loopback = (key) => {
    const url = URL.parse(env[key] ?? '');
    assert(
      url &&
        ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) &&
        ['http:', 'https:'].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash,
      'Freight demo not run. Set ' +
        key +
        ' to a loopback HTTP service origin.',
    );
    return url.origin;
  };
  const upstream = loopback('EVIDENCE_DEMO_UPSTREAM_URL');
  const target = loopback('EVIDENCE_DEMO_SETTLEMENT_URL');
  assert.notEqual(
    upstream,
    target,
    'Expected distinct freight service origins',
  );
  return { upstream, target };
}

export function signedFreight(steps, upstream, settlement) {
  const receipt = unique(
    steps.filter(
      (s) =>
        s.method === 'POST' &&
        new URL(s.url).origin === upstream &&
        new URL(s.url).pathname.endsWith('/cargo-signoff/confirmation'),
    ),
    'Expected one upstream signoff',
  );
  assert.equal(receipt.status, 201);
  assert(
    steps.indexOf(receipt) < steps.indexOf(settlement),
    'Settlement precedes signoff',
  );
  const id = unique(
    receipt.assertions.filter((item) => item.path === 'jsonpath.$["id"]'),
    'Missing signoff ID',
  );
  assert(typeof id.actual === 'string' && id.actual.length > 0);
  assert.equal(id.actual, id.expected);
  return checkValue(settlement, '["signoff_id"]', id.actual);
}

export async function freightCheck(d, flow, payable) {
  const { upstream, target } = freightEndpoints();
  const map = Object.fromEntries(upstreamContexts.map((id) => [id, upstream]));
  return runCase(
    d,
    target,
    flow,
    'happy',
    ['--scope', settlementContext, '--stub-map', JSON.stringify(map)],
    undefined,
    (report) => {
      const steps = checkedSteps(report, target, flow, 'happy');
      assert.deepEqual(
        new Set(steps.map((step) => new URL(step.url).origin)),
        new Set([target, upstream]),
      );
      const step = unique(
        steps.filter(
          (step) =>
            step.url === target + '/freight-settlements' &&
            step.method === 'POST',
        ),
        'Expected one settlement',
      );
      assert.equal(step.status, 201);
      return {
        flow,
        steps: steps.length,
        signoffId: signedFreight(steps, upstream, step),
        payableMinor: checkValue(step, '["payable_minor"]', payable),
        targetContext: settlementContext,
        stubEndpoint: upstream,
        stubContexts: upstreamContexts,
      };
    },
  );
}
