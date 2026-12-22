import assert from 'node:assert/strict';
import test from 'node:test';
import { overview, validateSources } from '../overview.mjs';
function inputs() {
  const sample = {
    modelDigest: 'a'.repeat(64),
    acceptanceDigest: 'b'.repeat(64),
  };
  const shared = {
    mode: 'record',
    review: 'pending',
    appDigest: 'same',
    status: 'passed',
    shots: overview.cues.map(({ id }) => ({ id, status: 'passed' })),
  };
  return [
    {
      ...shared,
      ...sample,
      input: 'column-subscription',
      afterSnapshot: { ...sample },
      scene: 'subscription-proof',
    },
    {
      ...shared,
      ...sample,
      input: 'column-subscription',
      afterSnapshot: { ...sample },
      scene: 'story-whatif',
    },
    {
      ...shared,
      scene: 'payment-channel',
      modelDigest: 'after',
      source: { parentRun: 'live' },
    },
    {
      ...shared,
      scene: 'E12',
      runId: 'live',
      before: sample.modelDigest,
      after: 'after',
      reopened: 'after',
      ai: 'live',
      generation: 'settled',
      receipts: {
        explain: { readOnly: true },
        late: { readOnly: true },
        E12: { complete: true },
      },
      journeys: ['a', 'b', 'c'],
      assertions: [{ label: 'export --verify', status: 'passed' }],
    },
  ];
}
test('private overview permits pending review but production requires approved sources', () => {
  const runs = inputs();
  validateSources(runs, true);
  assert.throws(() => validateSources(runs, false), /Unapproved/);
  for (const m of runs) m.review = 'approved';
  validateSources(runs, false);
  const total = overview.cues.reduce((n, s) => n + s.seconds, 0);
  assert(total >= 90 && total <= 120);
});
test('refuse broken candidate, stale snapshot, missing cuts, unverified replays or missing authorization', () => {
  for (const mutate of [
    (r) => (r[0].appDigest = 'old'),
    (r) => (r[0].modelDigest = 'old'),
    (r) => (r[1].shots = []),
    (r) => (r[3].receipts = {}),
    (r) => (r[3].assertions = []),
    (r) => (r[2].source.parentRun = 'other'),
    (r) => r[3].journeys.pop(),
    (r) => r.pop(),
  ]) {
    const runs = inputs();
    mutate(runs);
    assert.throws(() => validateSources(runs, true));
  }
});
