import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { checkedJson, evidence, indexTrials, key, sha256 } from './trials.mjs';
import {
  validateReply,
  fullBatches,
  grader,
  model,
} from '../../../../tools/evals/batches.mjs';
import { approvedConfig } from '../../../../tools/evals/release-gate.mjs';
import {
  judgeAttempts,
  judgeReliability,
} from '../../../../tools/evals/judge-attempts.mjs';
import {
  applyBlindReview,
  prepareBlindReview,
  collectBlindReview,
} from '../../../../tools/evals/blind-review.mjs';

const save = (file, value) =>
  writeFileSync(file, JSON.stringify(value, null, 2), {
    flag: 'wx',
    mode: 0o600,
  });

// Only historical reports without attempt ledgers can receive two further calls.
// Never resolve file references or load a provider config from the archive.
export function legacyQueue(report, reportSha256, judgeInput) {
  const suite = report.config?.tags?.suite;
  const spec = fullBatches.find((batch) => batch.suite === suite);
  if (
    !spec ||
    report.runtimeOptions?.cache !== false ||
    report.runtimeOptions.repeat !== spec.repeat
  )
    throw new Error('Expected an uncached historical business suite');
  const trials = indexTrials(report, suite, spec.ids, spec.repeat, undefined, {
    structured: true,
  });
  const queue = [];
  const rowIds = new Set();
  for (const { caseId, repeatIndex, row } of trials) {
    const grade = row.gradingResult.componentResults.find(
      (c) => c.assertion.metric === 'Business response',
    );
    if (typeof row.id !== 'string' || !row.id.trim() || rowIds.has(row.id))
      throw new Error('Missing or duplicate report row ID');
    rowIds.add(row.id);
    if (grade.metadata?.replyJudgment?.verdict !== 'invalid') continue;
    if (
      Object.hasOwn(grade.metadata, 'judgeAttempts') ||
      row.testCase.options?.provider?.id !== grader ||
      row.provider?.id !==
        'evidence-pi:magpie:' + model + ':default:omit-none' ||
      row.response.cached ||
      grade.pass ||
      row.vars?.frozen !== undefined ||
      row.testCase.metadata?.expectedJudgeVerdict !== undefined
    )
      throw new Error('Unexpected provider or existing judge attempts');
    evidence(row);
    const { messages, ...blindInput } = judgeInput(
      row.response.output,
      row.vars,
    );
    const { request, material, turns, answer } = blindInput;
    const prompt = material ? request + '\n\n' + material : request;
    if (row.prompt?.raw !== prompt)
      throw new Error('Cannot verify original prompt');
    queue.push({
      suite,
      caseId,
      repeatIndex,
      rowId: row.id,
      reportSha256,
      inputSha256: sha256(messages),
      blindInput,
      frozen: {
        request,
        material,
        turns,
        answer,
        criterion: row.vars.criterion,
      },
      original: judgeAttempts(grade, { grader, echo: false })[0],
    });
  }
  if (!queue.length) throw new Error('No legacy invalid judgments');
  return queue;
}

const receiptFile = (directory, trial) =>
  join(directory, trial.caseId + '-' + trial.repeatIndex + '.json');

function recoveredTrial({ original, frozen, ...trial }, grade, receiptSha256) {
  if (!Array.isArray(grade.metadata?.judgeAttempts))
    throw new Error('Missing retry receipts for ' + key(trial));
  const retries = judgeAttempts(grade, {
    grader,
    maxAttempts: 2,
    inputSha256: trial.inputSha256,
  });
  const reply = grade.metadata.replyJudgment;
  validateReply(
    grade,
    trial,
    trial.blindInput.requirements.map(({ checkId }) => checkId),
    frozen.answer,
  );
  if (grade.pass !== (reply.verdict === 'pass'))
    throw new Error('Incorrect reply summary for ' + key(trial));
  return {
    ...trial,
    receiptSha256,
    judgeAttempts: [
      original,
      ...retries.map((entry) => ({ ...entry, attempt: entry.attempt + 1 })),
    ],
    reply,
  };
}

function summarize(receipts) {
  const results = receipts.map(({ blindInput, ...row }) => row);
  const retries = judgeReliability(
    results.map(({ judgeAttempts }) => ({
      judgeAttempts: judgeAttempts.slice(1),
    })),
  );
  return {
    judgeReliability: judgeReliability(results),
    retryCost: retries.judgeCost,
    knownRetryCost: retries.knownCost,
    missingRetryCosts: retries.missingCosts,
    pending: results.filter((row) => row.reply.verdict === 'invalid').length,
    results,
  };
}

export async function retryLegacy(queue, directory, judgeFrozenReply) {
  const receipts = [];
  for (const trial of queue) {
    const { frozen } = trial;
    const grade = await judgeFrozenReply(
      frozen.answer,
      {
        vars: { frozen },
        test: {
          options: {
            provider: {
              id: grader,
              config: { temperature: 0, store: false, maxRetries: 0 },
            },
          },
        },
      },
      2,
    );
    const file = receiptFile(directory, trial);
    save(file, grade);
    receipts.push(recoveredTrial(trial, grade, sha256(readFileSync(file))));
  }
  prepareBlindReview(receipts, join(directory, 'blind-review'));
  const summary = summarize(receipts);
  save(join(directory, 'summary.json'), summary);
  return summary;
}

export function collectLegacy(queue, directory) {
  const summary = JSON.parse(
    readFileSync(join(directory, 'summary.json'), 'utf8'),
  );
  const receipts = queue.map((trial, i) => {
    const file = receiptFile(directory, trial);
    const digest = summary.results[i].receiptSha256;
    const grade = checkedJson(readFileSync(file), digest, file);
    return recoveredTrial(trial, grade, digest);
  });
  if (!summary.pending || !isDeepStrictEqual(summary, summarize(receipts)))
    throw new Error('Missing or changed recovery evidence');
  const reviews = collectBlindReview(receipts, join(directory, 'blind-review'));
  const reviewCost = reviews.every((row) => row.reviewCost !== null)
    ? reviews.reduce((sum, row) => sum + row.reviewCost, 0)
    : null;
  return {
    ...summary,
    reviews,
    reviewCost,
    ...applyBlindReview(summary.results, reviews),
  };
}

async function run(options) {
  const {
    report,
    sha256: digest,
    output,
    authorize,
    budget,
    collect,
  } = options;
  if (!report || !digest || !output || (collect && (authorize || budget)))
    throw new Error(
      'Expected --report FILE --sha256 DIGEST --output NEW_DIRECTORY',
    );
  const source = checkedJson(readFileSync(report), digest, report);
  const { judgeInput, judgeFrozenReply } = await import(
    '../../dist/promptfoo/judgeAssert.js'
  );
  const queue = legacyQueue(source, digest, judgeInput);
  if (collect) {
    const result = collectLegacy(queue, collect);
    mkdirSync(output, { mode: 0o700 });
    save(join(output, 'reviews.json'), result);
    if (result.pendingHuman.length) process.exitCode = 1;
    return;
  }
  if (authorize) approvedConfig({ stage: 'calibration', authorize, budget });
  mkdirSync(output, { mode: 0o700 });
  save(join(output, 'queue.json'), {
    reportSha256: digest,
    budget,
    authorized: !!authorize,
    tasks: queue.map(({ blindInput, frozen, ...trial }) => ({
      ...trial,
      answerSha256: sha256(frozen.answer),
    })),
  });
  if (!authorize) return;
  const { cache } = await import('promptfoo');
  cache.disableCache();
  const summary = await retryLegacy(queue, output, judgeFrozenReply);
  if (summary.pending) process.exitCode = 1;
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  process.umask(0o077);
  process.env.PROMPTFOO_DISABLE_TELEMETRY = '1';
  process.env.PROMPTFOO_DISABLE_UPDATE = '1';
  const { values } = parseArgs({
    options: {
      report: { type: 'string' },
      sha256: { type: 'string' },
      output: { type: 'string' },
      collect: { type: 'string' },
      authorize: { type: 'boolean' },
      budget: { type: 'string' },
    },
  });
  await run(values);
}
