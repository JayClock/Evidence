import { mkdtempSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { syncReads } from './stories.js';
import { expect, it } from 'vitest';
import { resolve } from 'node:path';
import { readWorkspaceSnapshot } from './workspaces.js';
import { projectFlow, runJourney, simulateStory } from './simulation.js';
const root = resolve(
  import.meta.dirname,
  '../../../examples/column-subscription',
);
it('replays the selected journey, preserving its authored business clock and facts after a what-if', async () => {
  const { document } = await readWorkspaceSnapshot(root);
  const original = structuredClone(document);
  const id = 'journey-subscribe-prepaid';
  const { flow } = runJourney(root, document, id);
  expect(flow.journey).toBe(true);
  expect(flow.flowId).toBe(id);
  const request = flow.steps.find(
    (s) => s.entityKind === 'fulfillment_request' && s.asOf,
  );
  if (!request) throw Error('Fixture missing request');
  const { triggers } = simulateStory(root, document, id, request.ref);
  expect(triggers.length).toBeGreaterThan(0);
  const result = simulateStory(root, document, id, request.ref, triggers[0].id);
  expect(result.evaluation?.trigger.id).toBe(triggers[0].id);
  expect(document).toEqual(original);
  expect(projectFlow(root, document, id).flow.steps).toEqual(flow.steps);
  expect(() => projectFlow(root, document, 'not-a-flow')).toThrow(
    'FLOW_NOT_FOUND',
  );
  expect(() => runJourney(root, document, 'subscribe-core')).toThrow(
    'NOT_A_JOURNEY',
  );
}, 15000);

it('synchronizes derived reads twice without changing the source digest', async () => {
  const copy = mkdtempSync(resolve(tmpdir(), 'p6-reads-'));
  try {
    cpSync(resolve(root, '.evidence/model'), resolve(copy, '.evidence/model'), {
      recursive: true,
    });
    const count = await syncReads(copy);
    expect(count).toBeGreaterThan(0);
    const first = await readWorkspaceSnapshot(copy);
    expect(await syncReads(copy)).toBe(count);
    expect((await readWorkspaceSnapshot(copy)).sourceDigest).toBe(
      first.sourceDigest,
    );
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
});
