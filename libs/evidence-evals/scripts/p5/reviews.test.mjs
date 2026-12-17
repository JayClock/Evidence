import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  collectReviews,
  judgeErrors,
  prepareReviews,
  validateReviews,
} from './reviews.mjs';
import { sha256 } from './trials.mjs';

const trials = ['先核实到账', '只看扣款'].map((output, repeatIndex) => ({
  suite: 'test',
  caseId: 'A',
  repeatIndex,
  row: { response: { output } },
}));
const mapping = trials.map(({ row, ...fields }) => ({
  ...fields,
  id: 'blind-' + fields.repeatIndex,
  answerSha: sha256(row.response.output),
}));
const vote = (i, reviewer, pass) => ({
  id: mapping[i].id,
  reviewer,
  pass,
  excerpt: trials[i].row.response.output.slice(-2),
  reason: '检查本笔到账',
  confidence: 'high',
});
const first = [vote(0, 'alpha', true), vote(1, 'alpha', false)];
const second = [vote(1, 'beta', false), vote(0, 'beta', true)];

test('prepares two blind inputs without paths, rubric, old verdicts or trial keys', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'p5-blind-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, 'review');
  const source = trials.map((trial) => ({
    ...trial,
    row: {
      ...trial.row,
      success: true,
      vars: {
        request: 'request',
        material: 'file://private',
        criterion: 'secret',
      },
      prompt: { raw: 'request\n\nmaterial' },
    },
  }));
  prepareReviews(source, out);
  const read = (name) => JSON.parse(readFileSync(join(out, name), 'utf8'));
  const ids = read('private-map.json');
  for (const reviewer of ['alpha', 'beta']) {
    const batch = read(reviewer + '/input.json');
    assert.equal(batch.length, 2);
    for (const { id, repeatIndex } of ids)
      assert.deepEqual(
        batch.find((r) => r.id === id),
        {
          id,
          request: 'request',
          material: 'material',
          answer: source[repeatIndex].row.response.output,
        },
      );
  }
  assert.throws(() => prepareReviews(source, out), /EEXIST/);
});

test('blind consensus includes negative labels, keeps evidence and uses IDs regardless of order', () => {
  const labels = collectReviews(trials, mapping.toReversed(), first, second);
  validateReviews(trials, labels);
  assert.deepEqual(
    labels.map((r) => r.pass),
    [true, false],
  );
  assert.ok(
    labels.every((r) => r.source === 'ai-consensus' && !r.adjudication),
  );
  assert.deepEqual(labels[0].votes, [first[0], second[1]]);
  for (const change of [
    { pass: false },
    { answerSha: 'changed' },
    { source: 'human-adjudicated' },
    { votes: [first[0]] },
  ])
    assert.throws(() =>
      validateReviews(trials, [{ ...labels[0], ...change }, labels[1]]),
    );
});

test('only a human adjudication resolves disagreement', () => {
  const votes = [vote(0, 'beta', false), second[0]];
  const pending = collectReviews(trials, mapping, first, votes);
  assert.equal(pending[0].source, 'unresolved');
  assert.equal(pending[0].pass, null);
  assert.throws(() => validateReviews(trials, pending), /Unresolved/);
  const decision = vote(0, 'business', false);
  const labels = collectReviews(trials, mapping, first, votes, [decision]);
  validateReviews(trials, labels);
  assert.equal(labels[0].source, 'human-adjudicated');
  assert.equal(labels[0].pass, false);
  assert.throws(
    () => collectReviews(trials, mapping, first, votes, [first[0]]),
    /own vote/,
  );
  assert.throws(
    () => collectReviews(trials, mapping, first, second, [decision]),
    /consensus/,
  );
});

test('fails closed on missing, duplicated or misattributed evidence', () => {
  for (const votes of [
    first,
    second.slice(1),
    [...second, second[0]],
    [second[0], { ...second[1], excerpt: '捏造' }],
  ])
    assert.throws(() => collectReviews(trials, mapping, first, votes));
  assert.throws(
    () =>
      collectReviews(
        trials,
        mapping.toReversed().map((r, i) => ({ ...r, repeatIndex: i })),
        first,
        second,
      ),
    /mismatch/,
  );
  validateReviews(
    trials,
    mapping.map((r) => ({
      ...r,
      pass: true,
      reviewer: 'expert',
      reason: 'verified',
    })),
  );
});

test('reports false accepts and rejects separately and distinguishes an unrun judge', () => {
  const rows = collectReviews(trials, mapping, first, second).map((review) => ({
    ...review,
    review,
    original: { judge: { pass: !review.pass } },
    judge: null,
  }));
  assert.deepEqual(judgeErrors(rows, 'original'), {
    falseAccepts: ['test/A/1'],
    falseRejects: ['test/A/0'],
  });
  assert.equal(judgeErrors(rows, 'current'), null);
});
