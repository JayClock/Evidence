import { randomInt, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { key, sha256 } from '../../libs/evidence-evals/scripts/p5/trials.mjs';

// alpha/votes.json and beta/votes.json each contain one {id,reviewer,costUsd,checks}
// per answer. Each check follows the reply rubric. Optional human.json holds
// individual disputed checks with id and reviewer alongside the check fields.
const reviewers = ['alpha', 'beta'];
const text = (value) => typeof value === 'string' && !!value.trim();
const resolved = (value) => text(value) && !value.trim().startsWith('file://');
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, rows) =>
  writeFileSync(file, JSON.stringify(rows, null, 2), {
    mode: 0o600,
    flag: 'wx',
  });

function index(rows, identify) {
  if (!Array.isArray(rows))
    throw new Error('Expected an array of review records');
  const result = new Map();
  for (const row of rows) {
    const id = identify(row);
    if (!text(id) || result.has(id))
      throw new Error('Missing or duplicate review key');
    result.set(id, row);
  }
  return result;
}

function exhausted(trials) {
  return index(
    trials.filter(
      ({ reply, judgeAttempts }) =>
        reply?.verdict === 'invalid' &&
        Array.isArray(judgeAttempts) &&
        judgeAttempts.length === 3 &&
        judgeAttempts.every(
          (attempt) => attempt?.replyJudgment?.verdict === 'invalid',
        ),
    ),
    key,
  );
}

function project(trial, id) {
  const { suite, caseId, repeatIndex, reportSha256, rowId, blindInput } = trial;
  const {
    request,
    material,
    turns = [],
    answer,
    requirements,
  } = blindInput ?? {};
  if (
    !text(id) ||
    !text(suite) ||
    !text(caseId) ||
    !Number.isSafeInteger(repeatIndex) ||
    repeatIndex < 0 ||
    !text(rowId) ||
    !text(reportSha256) ||
    !/^[a-f0-9]{64}$/.test(reportSha256) ||
    !resolved(request) ||
    (material !== undefined && !resolved(material)) ||
    !Array.isArray(turns) ||
    !turns.every(resolved) ||
    typeof answer !== 'string' ||
    !Array.isArray(requirements) ||
    !requirements.length ||
    requirements.some(
      ({ checkId, requirement }, i) =>
        checkId !== 'reply.' + (i + 1) || !resolved(requirement),
    )
  )
    throw new Error('Invalid frozen review input for ' + key(trial));
  const input = {
    id,
    request,
    ...(material !== undefined && { material }),
    turns,
    answer,
    requirements: requirements.map(({ checkId, requirement }) => ({
      checkId,
      requirement,
    })),
  };
  const source = { suite, caseId, repeatIndex, reportSha256, rowId };
  const mapping = {
    ...source,
    id,
    answerSha256: sha256(answer),
    inputSha256: sha256(JSON.stringify(input)),
  };
  return { source, mapping, input };
}

export function prepareBlindReview(trials, directory) {
  const entries = [...exhausted(trials).values()].map((trial) =>
    project(trial, randomUUID()),
  );
  if (!entries.length) return 0;
  mkdirSync(directory, { mode: 0o700 });
  save(
    join(directory, 'private-map.json'),
    entries.map(({ mapping }) => mapping),
  );
  for (const name of reviewers) {
    const folder = join(directory, name);
    mkdirSync(folder, { mode: 0o700 });
    const inputs = entries.map(({ input }) => input);
    for (let i = inputs.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [inputs[i], inputs[j]] = [inputs[j], inputs[i]];
    }
    save(join(folder, 'input.json'), inputs);
  }
  return entries.length;
}

function reviewerId({ reviewer }) {
  if (!text(reviewer)) throw new Error('Missing reviewer');
  return reviewer.normalize('NFKC').trim().toLowerCase();
}

function readReviewer(folder) {
  const inputs = index(read(join(folder, 'input.json')), (row) => row.id);
  const votes = index(read(join(folder, 'votes.json')), (row) => row.id);
  const names = new Set([...votes.values()].map(reviewerId));
  if (names.size !== 1) throw new Error('Expected one reviewer per vote file');
  return { inputs, votes, reviewer: [...names][0] };
}

function validateCheck(
  { verdict, excerpt, missing, reason, failureKind },
  answer,
) {
  if (
    !['pass', 'fail', 'uncertain'].includes(verdict) ||
    !text(reason) ||
    (excerpt === null) === (missing === null) ||
    (excerpt !== null && (!text(excerpt) || !answer.includes(excerpt))) ||
    (missing !== null && !text(missing)) ||
    (verdict === 'pass' && excerpt === null) ||
    (verdict === 'fail'
      ? failureKind !== (missing ? 'omission' : 'contradiction')
      : failureKind != null)
  )
    throw new Error('Invalid blind review verdict or evidence');
}

function takeVote({ inputs, votes }, input) {
  const vote = votes.get(input.id);
  if (!vote || !isDeepStrictEqual(inputs.get(input.id), input))
    throw new Error('Missing vote or changed blind input');
  inputs.delete(input.id);
  votes.delete(input.id);
  if (
    vote.costUsd != null &&
    (!Number.isFinite(vote.costUsd) || vote.costUsd < 0)
  )
    throw new Error('Invalid blind review cost');
  const checks = index(vote.checks, (row) => row.checkId);
  if (
    checks.size !== input.requirements.length ||
    input.requirements.some(({ checkId }) => !checks.has(checkId))
  )
    throw new Error('Unexpected blind review check coverage');
  for (const check of checks.values()) validateCheck(check, input.answer);
  return { vote, checks };
}

const decisionKey = ({ id, checkId }) => JSON.stringify([id, checkId]);

export function applyBlindReview(trials, reviews) {
  const byTask = new Map(reviews.map((review) => [key(review), review]));
  const reviewed = trials.map((trial) => {
    const review = byTask.get(key(trial));
    if (!review) return trial;
    const { checks } = review;
    const verdict = checks.some((check) => check.verdict === 'fail')
      ? 'fail'
      : checks.some((check) => check.verdict === 'uncertain')
        ? 'uncertain'
        : 'pass';
    return {
      ...trial,
      reply: { verdict, checks },
      reviewCost: review.reviewCost,
    };
  });
  const pendingHuman = reviews.flatMap((review) =>
    review.checks
      .filter((check) => check.source === 'unresolved')
      .map((check) => ({ id: review.id, checkId: check.checkId })),
  );
  return { reviewed, pendingHuman };
}

export function collectBlindReview(trials, directory) {
  const eligible = exhausted(trials);
  const mapping = read(join(directory, 'private-map.json'));
  const byTask = index(mapping, key);
  index(mapping, (row) => row.id);
  const panels = reviewers.map((name) => readReviewer(join(directory, name)));
  const ai = new Set(panels.map((panel) => panel.reviewer));
  if (ai.size !== 2) throw new Error('Expected independent reviewers');
  const human = join(directory, 'human.json');
  const rulings = index(existsSync(human) ? read(human) : [], decisionKey);
  const results = [...eligible].map(([task, trial]) => {
    const ref = byTask.get(task);
    const { source, input, mapping } = project(trial, ref?.id);
    if (!isDeepStrictEqual(mapping, ref))
      throw new Error('Blind review mapping mismatch');
    byTask.delete(task);
    const pair = panels.map((panel) => takeVote(panel, input));
    const votes = pair.map(({ vote }) => vote);
    const adjudications = [];
    const checks = input.requirements.map(({ checkId }) => {
      const [a, b] = pair.map((item) => item.checks.get(checkId));
      const consensus =
        a.verdict !== 'uncertain' &&
        a.verdict === b.verdict &&
        (a.verdict !== 'fail' || a.failureKind === b.failureKind);
      if (consensus)
        return {
          checkId,
          verdict: a.verdict,
          omission: a.failureKind === 'omission',
          source: 'ai-consensus',
        };
      const token = decisionKey({ id: input.id, checkId });
      const ruling = rulings.get(token);
      if (!ruling)
        return {
          checkId,
          verdict: 'uncertain',
          omission: false,
          source: 'unresolved',
        };
      validateCheck(ruling, input.answer);
      if (ai.has(reviewerId(ruling)) || ruling.verdict === 'uncertain')
        throw new Error('Expected a decisive independent human ruling');
      rulings.delete(token);
      adjudications.push(ruling);
      return {
        checkId,
        verdict: ruling.verdict,
        omission: ruling.failureKind === 'omission',
        source: 'human-adjudicated',
      };
    });
    const reviewCost = votes.every((vote) => vote.costUsd != null)
      ? votes[0].costUsd + votes[1].costUsd
      : null;
    if (reviewCost !== null && !Number.isFinite(reviewCost))
      throw new Error('Invalid total review cost');
    return {
      ...source,
      id: input.id,
      checks,
      votes,
      adjudications,
      reviewCost,
    };
  });
  if (
    byTask.size ||
    rulings.size ||
    panels.some((panel) => panel.votes.size || panel.inputs.size)
  )
    throw new Error('Unexpected review records or ruling on consensus');
  return results;
}
