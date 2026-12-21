import path from 'node:path';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { assert, expect, it, onTestFinished } from 'vitest';
import { writeDirectoryAtomically } from '@evidence/model-io';
import { projectImplementationArtifacts } from '../../src/extensions.js';
import {
  implementationByteDigest,
  readPublishedImplementation,
} from '../../src/implementationArtifacts.js';
import {
  exampleRoot,
  loadExamplePlan,
} from '../support/fulfillmentExamples.js';
import { runScopedStubFixture } from '../support/scopedStubFixture.js';

const example = 'lab-testing-commission';

it('resolves both lab polling cases from the published manifest and their individual cards', async () => {
  const { document, plan, snapshot } = await loadExamplePlan(example);
  const implementation = projectImplementationArtifacts({
    model: document,
    plan,
    delivery: snapshot,
  });
  const directory = await mkdtemp(
    path.join(tmpdir(), 'evidence-lab-implementation-'),
  );
  onTestFinished(() => rm(directory, { recursive: true, force: true }));
  const implementationDir = path.join(directory, 'implementation');
  writeDirectoryAtomically(implementationDir, implementation.files);
  for (const [operationId, request, confirmation, name] of [
    ['requestRequestLabTest', 'run', 'report', 'confirmation.lab-test'],
    ['requestRequestRetest', 'retest', 'revised', 'confirmation.retest'],
  ]) {
    const files = new Map<string, Buffer>();
    const flowId = 'disputed-retest-flow';
    const occurrenceId = `${flowId}#${request}`;
    const card = readPublishedImplementation(
      {
        readImplementation(file) {
          const bytes = readFileSync(path.join(implementationDir, file));
          files.set(file, bytes);
          return bytes;
        },
      },
      { flowId, occurrenceId },
    );
    const entry = implementation.manifest.data.slices.find(({ operations }) =>
      operations.some((operation) => operation.operationId === operationId),
    );
    assert(entry);
    expect([...files.keys()]).toEqual(['manifest.json', entry.file]);
    expect(implementationByteDigest(files.get(entry.file)!)).toBe(
      entry.byteDigest,
    );
    expect(
      card.data.cases.find(
        (item) => item.flowId === flowId && item.occurrenceId === occurrenceId,
      )?.step,
    ).toMatchObject({
      status: 202,
      route: { operationId },
      asyncPoll: {
        results: [
          expect.objectContaining({
            name,
            afterStepRef: `${flowId}#${confirmation}`,
          }),
        ],
      },
    });
  }
}, 15_000);

it.each([
  ['standard-test-report', 1],
  ['disputed-retest-flow', 2],
])(
  'exercises the laboratory callbacks and result links in %s',
  async (name, polls) => {
    const workspaceRoot = exampleRoot(example);
    const { snapshot, plan, suitePath } = await loadExamplePlan(example);
    expect(
      snapshot.asyncSeams.filter(
        ({ httpAsyncAcceptance }) => httpAsyncAcceptance,
      ),
    ).toHaveLength(2);
    const flow = plan.data.flows.find(({ id }) => id === name)!;
    expect(
      flow.steps.filter(
        ({ status, asyncPoll }) => status === 202 && asyncPoll?.results.length,
      ),
    ).toHaveLength(polls);
    const { steps } = await runScopedStubFixture(
      { workspaceRoot, suitePath },
      plan,
      name,
      [...new Set(snapshot.routes.map(({ contextRef }) => contextRef))],
    );
    expect(
      steps.filter(({ passed, driftIssues }) => !passed || driftIssues?.length),
    ).toEqual([]);
    expect(steps.filter(({ status }) => status === 202)).toHaveLength(polls);
  },
  30_000,
);
