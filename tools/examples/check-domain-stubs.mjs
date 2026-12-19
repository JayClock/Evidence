import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stubFixture } from './stub-fixture.mjs';

// Use a fresh stub per flow, including the upstream contexts of cross-layer journeys.
const root = resolve('examples', process.argv[2]);
const { suite, contract, run } = await stubFixture(root);
const contexts = new Set(
  suite.flows.flatMap((flow) => flow.steps.map((step) => step.contextRef)),
);
const stubContract = contract([...contexts]);
const data = resolve(root, 'reference-data.json');
if (existsSync(data))
  stubContract.readFixtures = JSON.parse(readFileSync(data, 'utf8'));
const steps = await run(suite, {
  stubContract,
  targetUrl: 'http://stub.evidence.invalid',
  scope: '@stub',
  stubMap: new Map(),
  strictDrift: true,
  timeoutMs: suite.execution.acceptance.timeoutMs,
  concurrency: 3,
  bail: false,
});
const failures = steps.filter(
  (step) => !step.skipped && (!step.passed || step.driftIssues?.length),
);
assert.deepEqual(
  failures.map(({ flow, name, assertions, driftIssues, failureDetails }) => ({
    flow,
    name,
    errors: assertions.filter((a) => !a.passed),
    driftIssues,
    failureDetails,
  })),
  [],
);
assert.equal(steps.filter((step) => step.skipped).length, 0);
assert.equal(new Set(steps.map((step) => step.flow)).size, suite.flows.length);
console.log(
  `PASS: ${process.argv[2]} stubs (${suite.flows.length} flows, ${steps.length} HTTP steps)`,
);
