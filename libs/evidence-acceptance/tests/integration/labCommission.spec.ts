import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { compileAcceptancePlan } from '@evidence/acceptance-compiler';
import { digestBytes } from '@evidence/schema';
import { renderCompiledAcceptancePlan } from '../../src/renderers/suiteRenderer.js';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import { exampleRoot, loadExample } from '../support/fulfillmentExamples.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';

it('preserves the published bytes and digests of both lab polling cards', async () => {
  const example = 'lab-testing-commission';
  const { document, snapshot, projection, deliveryPolicy } =
    await loadExample(example);
  const files = renderCompiledAcceptancePlan(
    compileAcceptancePlan(document, projection, undefined, deliveryPolicy),
    { model: document, delivery: snapshot },
  );
  const directory = path.join(exampleRoot(example), '.evidence/acceptance');
  const digests = JSON.parse(
    await readFile(
      path.join(directory, 'evidence-output-digests.json'),
      'utf8',
    ),
  );
  const index = 'index/manifest.json';
  const generatedIndex = JSON.parse(files[index]!);
  const { slices } = JSON.parse(
    await readFile(path.join(directory, index), 'utf8'),
  ) as {
    slices: { sliceKey: string; digest: string }[];
  };
  for (const sliceKey of ['requestRequestLabTest', 'requestRequestRetest']) {
    const file = `index/slices/${sliceKey}.json`;
    expect(files[file], file).toBe(
      await readFile(path.join(directory, file), 'utf8'),
    );
    expect(digestBytes(files[file]!)).toBe(digests[file]);
    expect(generatedIndex.slices).toContainEqual(
      expect.objectContaining({
        sliceKey,
        digest: slices.find((slice) => slice.sliceKey === sliceKey)!.digest,
      }),
    );
  }
});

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
