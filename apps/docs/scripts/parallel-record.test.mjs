import assert from 'node:assert/strict';
import { test } from 'node:test';
import { measure } from './parallel-record.mjs';

function fixture() {
  const base = 'a'.repeat(40);
  const commit = 'b'.repeat(40);
  let id = 0;
  const event = (kind, time) => ({
    kind,
    at: new Date(time * 1000).toISOString(),
    id: ++id,
  });
  const lanes = ['product', 'backend', 'frontend', 'qa'].map((name, i) => ({
    name,
    base,
    issue: i + 1,
    pr: i + 10,
    commit,
    events: [event('start', i * 2), event('delivered', 8 + i * 2)],
  }));
  return {
    base,
    lanes,
    gate: { blocked: event('blocked', 7), resumed: event('resumed', 16) },
    required: ['query', 'page'],
    attempts: [
      {
        run: 1,
        commit,
        reportCommit: commit,
        checks: [{ id: 'query', passed: true }],
      },
    ],
  };
}

test('counts concurrent wall time once, excluding pauses and touching endpoints', () => {
  const data = fixture();
  const full = measure(data);
  assert.equal(full.overlap, 10);
  assert.equal(full.allFour, 2);
  assert.equal(full.first, 8);
  assert.equal(full.integrationWait, 9);
  data.lanes[1].events.splice(
    1,
    0,
    { kind: 'blocked', id: 21, at: new Date(2000).toISOString() },
    { kind: 'resumed', id: 22, at: new Date(8000).toISOString() },
  );
  const paused = measure(data);
  assert.equal(paused.tracks[1].waiting, 6);
  assert.equal(paused.overlap, 8);
  assert.equal(paused.allFour, 0);
});

test('keeps missing cases in the first denominator and never borrows passes from another attempt', () => {
  const data = fixture();
  data.attempts.push({
    ...data.attempts[0],
    run: 2,
    checks: [{ id: 'page', passed: true }],
  });
  const [first, second] = measure(data).results;
  assert.deepEqual(
    [first.passed, first.expected, first.missing],
    [1, 2, ['page']],
  );
  assert.deepEqual(second.missing, ['query']);
  data.attempts[0].reportCommit = data.base;
  assert.throws(() => measure(data), /revisions differ/);
});

test('rejects ambiguous timing, different baselines and missing evidence', () => {
  const data = fixture();
  data.lanes[0].events.reverse();
  assert.throws(() => measure(data), /Incomplete/);
  data.lanes[0].events.reverse();
  data.lanes[0].events[0].at = new Date(9000).toISOString();
  assert.throws(() => measure(data), /order/);
  data.lanes[0].base = 'c'.repeat(40);
  assert.throws(() => measure(data), /baseline/);
});
