import assert from 'node:assert/strict';
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { prepareBlindReview, collectBlindReview } from './blind-review.mjs';

const trial = (repeatIndex = 0) => ({
  suite: 'regression',
  caseId: 'S03',
  repeatIndex,
  rowId: 'row-' + repeatIndex,
  reportSha256: 'a'.repeat(64),
  reply: { verdict: 'invalid', checks: [] },
  judgeAttempts: [1, 2, 3].map((attempt) => ({
    attempt,
    replyJudgment: { verdict: 'invalid', checks: [], raw: 'private' },
  })),
  blindInput: {
    request: '报价意味着什么？',
    turns: ['有交付义务吗？'],
    material: '报价函',
    answer: '报价回应询价，尚未签约。' + repeatIndex,
    requirements: [
      { checkId: 'reply.1', requirement: '说明询价和报价的关系。', score: 0 },
      { checkId: 'reply.2', requirement: '说明交付义务。' },
    ],
    expectedJudgeVerdict: 'pass',
  },
});
const pass = {
  verdict: 'pass',
  excerpt: '报价回应询价',
  missing: null,
  reason: '明确回应',
};
const omission = {
  verdict: 'fail',
  failureKind: 'omission',
  excerpt: null,
  missing: '交付义务',
  reason: '未说明交付',
};
const contradiction = {
  verdict: 'fail',
  failureKind: 'contradiction',
  excerpt: '尚未签约',
  missing: null,
  reason: '存在冲突',
};
const uncertain = {
  verdict: 'uncertain',
  excerpt: '尚未签约',
  missing: null,
  reason: '证据不足',
};

function fixture(t, trials = [trial()]) {
  const root = mkdtempSync(join(tmpdir(), 'reply-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'review');
  const read = (file) => JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const write = (file, rows) =>
    writeFileSync(join(dir, file), JSON.stringify(rows), { mode: 0o600 });
  const count = prepareBlindReview(trials, dir);
  const map = read('private-map.json');
  const votes = (reviewer) =>
    map.map(({ id }) => ({
      id,
      reviewer,
      costUsd: 0.01,
      checks: [
        { checkId: 'reply.1', ...pass },
        { checkId: 'reply.2', ...omission },
      ],
    }));
  const left = votes('first');
  const right = votes('second');
  const collect = () => {
    write('alpha/votes.json', left);
    write('beta/votes.json', right.toReversed());
    return collectBlindReview(trials, dir);
  };
  return { dir, read, write, count, map, left, right, collect };
}

test('skips incomplete retries and rejects unresolved file references before exporting', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'reply-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'review');
  const row = trial();
  row.blindInput.material = 'file:///private/model';
  assert.throws(() => prepareBlindReview([row], dir), /frozen review input/);
  row.judgeAttempts.pop();
  assert.equal(prepareBlindReview([row], dir), 0);
  assert.throws(() => statSync(dir), /ENOENT/);
});

test('exports only exhausted judgments with independent restricted packets and no previous labels', (t) => {
  const one = trial(1);
  one.judgeAttempts.pop();
  const resolved = trial(2);
  resolved.reply.verdict = 'pass';
  const wrong = trial(3);
  wrong.judgeAttempts[1].replyJudgment.verdict = 'fail';
  const { dir, read, count, map, collect } = fixture(t, [
    trial(),
    one,
    resolved,
    wrong,
    trial(4),
  ]);
  assert.equal(count, 2);
  assert.notEqual(map[0].id, map[1].id);
  assert.throws(() => prepareBlindReview([trial()], dir), /EEXIST/);
  for (const name of ['alpha', 'beta']) {
    const rows = read(name + '/input.json');
    assert.equal(rows.length, 2);
    for (const { id, repeatIndex } of map) {
      const { request, material, turns, answer, requirements } =
        trial(repeatIndex).blindInput;
      assert.deepEqual(
        rows.find((row) => row.id === id),
        {
          id,
          request,
          material,
          turns,
          answer,
          requirements: requirements.map(({ checkId, requirement }) => ({
            checkId,
            requirement,
          })),
        },
      );
    }
    if (process.platform !== 'win32') {
      for (const path of [dir, join(dir, name)])
        assert.equal(statSync(path).mode & 0o777, 0o700);
      for (const path of ['private-map.json', name + '/input.json'])
        assert.equal(statSync(join(dir, path)).mode & 0o777, 0o600);
    }
  }
  for (const result of collect()) {
    assert.equal(result.reviewCost, 0.02);
    assert.deepEqual(
      result.checks.map(({ verdict, omission }) => [verdict, omission]),
      [
        ['pass', false],
        ['fail', true],
      ],
    );
    assert.deepEqual(
      result.votes.map((v) => v.reviewer),
      ['first', 'second'],
    );
  }
});

test('requires explicit human decisions for split votes, uncertain labels and conflicting failure kinds', (t) => {
  const { write, left, right, collect, map } = fixture(t);
  const { id } = map[0];
  const ruling = { id, reviewer: 'business', checkId: 'reply.2', ...omission };
  delete left[0].costUsd;
  for (const [a, b] of [
    [pass, omission],
    [omission, contradiction],
    [uncertain, uncertain],
    [pass, uncertain],
  ]) {
    left[0].checks[1] = { checkId: 'reply.2', ...a };
    right[0].checks[1] = { checkId: 'reply.2', ...b };
    const [result] = collect();
    assert.equal(result.reviewCost, null);
    assert.equal(result.checks[0].source, 'ai-consensus');
    assert.equal(result.checks[1].verdict, 'uncertain');
  }
  for (const invalid of [
    [{ ...ruling, reviewer: ' First ' }],
    [{ ...ruling, checkId: 'reply.1' }],
    [{ ...ruling, id: 'other' }],
    [ruling, ruling],
  ]) {
    write('human.json', invalid);
    assert.throws(collect);
  }
  write('human.json', [ruling]);
  const [result] = collect();
  assert.deepEqual(result.adjudications, [ruling]);
  assert.deepEqual(result.checks[1], {
    checkId: 'reply.2',
    verdict: 'fail',
    omission: true,
    source: 'human-adjudicated',
  });
});

test('rejects duplicated, missing or unsupported votes and mismatched frozen evidence', (t) => {
  const source = trial();
  const { read, write, left, right, collect, map } = fixture(t, [source]);
  const original = left.pop();
  assert.throws(collect);
  const [a, b] = original.checks;
  for (const patch of [
    { reviewer: right[0].reviewer },
    { costUsd: -1 },
    { costUsd: 'free' },
    { id: 'unknown' },
    { checks: [a] },
    { checks: [a, a] },
    { checks: [a, b, b] },
    { checks: [{ ...a, excerpt: '伪造' }, b] },
    { checks: [{ ...a, reason: '' }, b] },
    { checks: [a, { ...b, failureKind: 'contradiction' }] },
    { checks: [a, { ...b, excerpt: '报价' }] },
  ]) {
    left[0] = { ...original, ...patch };
    assert.throws(collect);
  }
  left[0] = original;
  for (const field of [
    'reportSha256',
    'caseId',
    'rowId',
    'answerSha256',
    'inputSha256',
  ]) {
    write('private-map.json', [{ ...map[0], [field]: 'other' }]);
    assert.throws(collect);
  }
  write('private-map.json', map);
  const [packet] = read('alpha/input.json');
  write('alpha/input.json', [{ ...packet, answer: '改写' }]);
  assert.throws(collect);
  write('alpha/input.json', [packet]);
  source.blindInput.turns.push('new prompt');
  assert.throws(collect);
});
