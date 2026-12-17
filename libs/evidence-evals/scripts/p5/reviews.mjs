import { randomInt, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { key, readArchive, sha256 } from './trials.mjs';

const filled = (text) => typeof text === 'string' && text.trim().length > 0;

function save(file, rows) {
  writeFileSync(file, JSON.stringify(rows, null, 2), {
    flag: 'wx',
    mode: 0o600,
  });
}

export function prepareReviews(trials, directory) {
  const mapping = [];
  const inputs = trials.map(({ suite, caseId, repeatIndex, row }) => {
    const id = randomUUID();
    const { request, example } = row.vars;
    const answer = row.response.output;
    const prompt = row.prompt.raw;
    if (prompt !== request && !prompt.startsWith(request + '\n\n'))
      throw new Error('Unexpected frozen prompt for ' + caseId);
    // File-backed vars may contain personal paths. Use only the rendered material.
    const material = prompt.slice(request.length + 2) || undefined;
    mapping.push({ id, suite, caseId, repeatIndex, answerSha: sha256(answer) });
    return { id, request, material, example, answer };
  });
  mkdirSync(directory, { mode: 0o700 });
  save(join(directory, 'private-map.json'), mapping);
  for (const name of ['alpha', 'beta']) {
    const folder = join(directory, name);
    mkdirSync(folder, { mode: 0o700 });
    const shuffled = inputs.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    save(join(folder, 'input.json'), shuffled);
  }
}

function index(rows, identify) {
  const result = new Map();
  for (const row of rows) {
    const id = identify(row);
    if (!filled(id) || result.has(id))
      throw new Error('Invalid or duplicate review ID: ' + id);
    result.set(id, row);
  }
  return result;
}

function checkDecision(vote, id, answer) {
  if (
    vote?.id !== id ||
    !filled(vote.reviewer) ||
    typeof vote.pass !== 'boolean' ||
    !filled(vote.reason) ||
    !filled(vote.excerpt) ||
    !answer.includes(vote.excerpt)
  )
    throw new Error('Invalid decision or excerpt for ' + id);
}

// Re-derive the label at ingestion. Never trust an edited summary or array order.
function resolveVotes({ id, votes, adjudication }, answer) {
  if (!filled(id) || !Array.isArray(votes) || votes.length !== 2)
    throw new Error('Expected two independent reviews for ' + id);
  for (const vote of votes) {
    checkDecision(vote, id, answer);
    if (!['low', 'medium', 'high'].includes(vote.confidence))
      throw new Error('Missing confidence for ' + id);
  }
  const [first, second] = votes;
  if (first.reviewer.trim() === second.reviewer.trim())
    throw new Error('Repeated reviewer for ' + id);
  if (first.pass === second.pass) {
    if (adjudication)
      throw new Error('Unexpected adjudication for consensus ' + id);
    return { source: 'ai-consensus', pass: first.pass };
  }
  if (!adjudication) return { source: 'unresolved', pass: null };
  checkDecision(adjudication, id, answer);
  if (votes.some((v) => v.reviewer.trim() === adjudication.reviewer.trim()))
    throw new Error('A reviewer cannot adjudicate their own vote');
  return { source: 'human-adjudicated', pass: adjudication.pass };
}

export function collectReviews(trials, mapping, first, second, decisions = []) {
  const mapped = index(mapping, key);
  const byId = (row) => row.id;
  const left = index(first, byId);
  const right = index(second, byId);
  const rulings = index(decisions, byId);
  const reviewers = [first, second].map(
    (rows) => new Set(rows.map((v) => v.reviewer)),
  );
  if (reviewers.some((names) => names.size !== 1))
    throw new Error('Expected one reviewer per file');
  const rows = trials.map(({ suite, caseId, repeatIndex, row }) => {
    const trial = { suite, caseId, repeatIndex };
    const ref = mapped.get(key(trial));
    const answer = row.response.output;
    if (ref?.answerSha !== sha256(answer))
      throw new Error('Review mapping mismatch for ' + key(trial));
    const { id, answerSha } = ref;
    const votes = [left.get(id), right.get(id)];
    const review = {
      ...trial,
      id,
      answerSha,
      votes,
      adjudication: rulings.get(id),
    };
    const label = resolveVotes(review, answer);
    mapped.delete(key(trial));
    left.delete(id);
    right.delete(id);
    rulings.delete(id);
    return { ...review, ...label };
  });
  if (mapped.size || left.size || right.size || rulings.size)
    throw new Error('Unexpected review records');
  return rows;
}

export function validateReviews(trials, reviews) {
  const byTrial = index(reviews, key);
  const seen = new Set();
  for (const trial of trials) {
    const review = byTrial.get(key(trial));
    if (!review || typeof review.pass !== 'boolean')
      throw new Error('Unresolved or missing review: ' + key(trial));
    byTrial.delete(key(trial));
    // Preserve pre-C4 human-only files.
    if (review.source === undefined && !('votes' in review)) {
      if (!filled(review.reviewer) || !filled(review.reason))
        throw new Error('Missing human reviewer or reason: ' + key(trial));
      continue;
    }
    const answer = trial.row.response.output;
    const label = resolveVotes(review, answer);
    if (
      seen.has(review.id) ||
      review.answerSha !== sha256(answer) ||
      review.source !== label.source ||
      review.pass !== label.pass
    )
      throw new Error('Invalid review provenance: ' + key(trial));
    seen.add(review.id);
  }
  if (byTrial.size) throw new Error('Unexpected review records');
}

export function judgeErrors(results, field) {
  const verdict = (r) => (field === 'original' ? r.original.judge : r.judge);
  if (results.some((r) => !r.review || !verdict(r))) return null;
  const mismatch = results.filter((r) => verdict(r).pass !== r.review.pass);
  return {
    falseAccepts: mismatch.filter((r) => !r.review.pass).map(key),
    falseRejects: mismatch.filter((r) => r.review.pass).map(key),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { values } = parseArgs({
    options: {
      archive: { type: 'string' },
      prepare: { type: 'string' },
      map: { type: 'string' },
      first: { type: 'string' },
      second: { type: 'string' },
      decisions: { type: 'string' },
      output: { type: 'string' },
    },
  });
  if (values.prepare) {
    prepareReviews(readArchive(values.archive), values.prepare);
  } else {
    const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
    const reviews = collectReviews(
      readArchive(values.archive),
      read(values.map),
      read(values.first),
      read(values.second),
      values.decisions ? read(values.decisions) : [],
    );
    save(values.output, reviews);
    const pending = reviews
      .filter((r) => r.source === 'unresolved')
      .map((r) => r.id);
    console.log(JSON.stringify({ reviews: reviews.length, pending }));
    if (pending.length) process.exitCode = 1;
  }
}
