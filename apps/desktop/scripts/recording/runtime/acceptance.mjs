import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { listen, close } from '../../../../../tools/examples/http-fixture.mjs';
import { root } from './workspace.mjs';
import { isolatedEnvironment } from './desktop.mjs';

const exec = promisify(execFile);
const rfp = () =>
  import('../../../../../examples/commodity-rfp/reference-server/server.mjs');

async function cli(d, args, profiles) {
  const env = isolatedEnvironment(path.dirname(d.workspace));
  if (profiles)
    env.EVIDENCE_ACCEPTANCE_AUTH_PROFILES = JSON.stringify(profiles);
  const { stdout, stderr } = await exec(
    process.execPath,
    [
      path.join(root, 'apps/cli/dist/cli.js'),
      ...args,
      '--workspace',
      d.workspace,
    ],
    {
      env,
      cwd: path.dirname(d.workspace),
      signal: d.signal,
      maxBuffer: 12 * 1024 * 1024,
      timeout: 30000,
    },
  );
  if (stderr) console.error(stderr);
  return stdout;
}
export async function verifyExport(d) {
  await cli(d, ['export', '--verify']);
}

export async function withService(server, run) {
  try {
    return await run(await listen(server));
  } finally {
    await close(server);
  }
}
export async function purchaseServer(run) {
  const { createReferenceServer } = await rfp();
  return withService(createReferenceServer(), run);
}

// The UI may still display a previous Stub response during a target switch.
// Observe the real service's own HTTP status without changing the request.
export async function desktopOrder(expectedStatus, action) {
  const { createReferenceServer } = await rfp();
  const server = createReferenceServer();
  const statuses = [];
  server.on('request', (request, response) => {
    if (request.method === 'POST' && request.url === '/commodity-orders')
      response.once('finish', () => statuses.push(response.statusCode));
  });
  return withService(server, async (endpoint) => {
    const result = await action(endpoint);
    assert.deepEqual(
      statuses,
      [expectedStatus],
      'Unexpected order requests at the selected reference service',
    );
    return { ...result, target: ['真实服务'], endpoint, status: statuses[0] };
  });
}

export async function desktopSigner() {
  const { fixtureActor } = await rfp();
  const story = JSON.parse(
    await readFile(
      path.join(
        root,
        'examples/commodity-rfp/.evidence/model/stories/story--direct-order.json',
      ),
      'utf8',
    ),
  );
  const role = story.steps.find((step) => step.id === 'sign').actorRef;
  return { primary: { [role]: { actor: fixtureActor(role) } } };
}

function unique(values, message) {
  assert.equal(values.length, 1, message);
  return values[0];
}

export function negativeFlow(flows) {
  return unique(
    flows.filter(
      ({ tier, derivation: d }) =>
        tier === 'derived_negative' &&
        d?.sourceFlowId === 'direct-order' &&
        d.sourceStepRef === 'direct-order#sign' &&
        d.rule === 'input.forbidden_field' &&
        d.distinguishingKey === 'total_amount_minor',
    ),
    'Expected one forbidden total price case',
  ).id;
}

export function checkedSteps(report, target, flow, tier) {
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
  const a = unique(
    step.assertions.filter((a) => a.path === 'jsonpath.$' + key),
    'Expected one assertion for ' + key,
  );
  assert.equal(a.expected, value);
  assert.equal(a.actual, value);
  return a.actual;
}

export function purchaseResult(report, target, flow, tier) {
  const steps = checkedSteps(report, target, flow, tier);
  assert(steps.every((step) => new URL(step.url).origin === target));
  const negative = tier === 'derived_negative';
  const step = unique(
    steps.filter(
      (s) => s.name === (negative ? flow + '#reject' : 'direct-order#sign'),
    ),
    'Expected a single signing step',
  );
  assert.equal(step.method, 'POST');
  assert.equal(step.url, target + '/commodity-orders');
  assert.equal(step.status, negative ? 422 : 201);
  assert.equal(step.expectedStatus, step.status);
  return {
    flow,
    steps: steps.length,
    status: step.status,
    ...(negative
      ? {
          code: checkValue(step, '.code', 'input.forbiddenField'),
          pointer: checkValue(
            step,
            '.errors[0].pointer',
            '/total_amount_minor',
          ),
        }
      : { total: checkValue(step, '["total_amount_minor"]', 4500) }),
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

export async function purchaseChecks(d) {
  const { projection } = JSON.parse(
    await readFile(
      path.join(d.workspace, '.evidence/acceptance/evidence-acceptance.json'),
      'utf8',
    ),
  );
  const { fixtureProfiles } = await rfp();
  for (const [flow, tier] of [
    ['direct-order', 'smoke'],
    [negativeFlow(projection.flows), 'derived_negative'],
  ]) {
    await d.check('CLI · ' + flow, () =>
      purchaseServer((target) =>
        runCase(d, target, flow, tier, [], fixtureProfiles(), (report) =>
          purchaseResult(report, target, flow, tier),
        ),
      ),
    );
  }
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
    receipt.assertions.filter((a) => a.path === 'jsonpath.$["id"]'),
    'Missing signoff ID',
  );
  assert(typeof id.actual === 'string' && id.actual.length > 0);
  assert.equal(id.actual, id.expected);
  return checkValue(settlement, '["signoff_id"]', id.actual);
}

export async function freightCheck(d, flow, payable) {
  const { createSettlementService, settlementContext } = await import(
    '../../../../../examples/freight-dispatch/reference-servers/settlement-service.mjs'
  );
  const { createWaybillService, upstreamContexts } = await import(
    '../../../../../examples/freight-dispatch/reference-servers/waybill-service.mjs'
  );
  return withService(createWaybillService(), (upstream) =>
    withService(createSettlementService(upstream), (target) => {
      const map = Object.fromEntries(
        upstreamContexts.map((id) => [id, upstream]),
      );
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
            new Set(steps.map((s) => new URL(s.url).origin)),
            new Set([target, upstream]),
          );
          const step = unique(
            steps.filter(
              (s) =>
                s.url === target + '/freight-settlements' &&
                s.method === 'POST',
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
    }),
  );
}
