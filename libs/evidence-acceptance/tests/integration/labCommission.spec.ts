import path from 'node:path';
import { expect, it } from 'vitest';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import { exampleRoot, loadExample } from '../support/fulfillmentExamples.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';

it.each([
  ['standard-test-report', 1],
  ['disputed-retest-flow', 2],
])(
  'exercises the laboratory callbacks and result links in %s',
  async (name, polls) => {
    const workspaceRoot = exampleRoot('lab-testing-commission');
    const suitePath = path.join(workspaceRoot, '.evidence/acceptance');
    const { snapshot } = await loadExample('lab-testing-commission');
    expect(
      snapshot.asyncSeams.filter(
        ({ httpAsyncAcceptance }) => httpAsyncAcceptance,
      ),
    ).toHaveLength(2);
    const suite = await readAcceptanceSuite(suitePath);
    const flow = suite.flows.find(({ id }) => id === name)!;
    expect(
      flow.steps.filter(
        ({ status, asyncPoll }) => status === 202 && asyncPoll?.results.length,
      ),
    ).toHaveLength(polls);
    const { steps } = await runScopedStubFixture(
      { workspaceRoot, suitePath },
      suite,
      flow,
      [...new Set(snapshot.routes.map(({ contextRef }) => contextRef))],
    );
    expect(
      steps.filter(({ passed, driftIssues }) => !passed || driftIssues?.length),
    ).toEqual([]);
    expect(steps.filter(({ status }) => status === 202)).toHaveLength(polls);
  },
  30_000,
);
