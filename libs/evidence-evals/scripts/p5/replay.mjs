import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { parse } from 'yaml';
import { evidence, key, readArchive, targeted } from './trials.mjs';
import { judgeErrors, validateReviews } from './reviews.mjs';

function grade(row, type) {
  const { pass, reason } = row.gradingResult.componentResults.find(
    (c) => c.assertion.type === type,
  );
  return { pass, reason };
}
export function compare(trials, assert, criteria = currentCriteria()) {
  return trials.map(({ suite, caseId, repeatIndex, row, source }) => {
    const result = {
      suite,
      caseId,
      repeatIndex,
      source,
      original: {
        js: grade(row, 'javascript'),
        judge: grade(row, 'llm-rubric'),
      },
      js: null,
      judge: null,
      human: null,
    };
    try {
      result.calls = evidence(row);
      result.usage = row.response.tokenUsage;
      result.latencyMs = row.latencyMs;
      result.llmTurns = row.response.metadata.draftMetrics.llmTurns;
      const vars = criteria.get(caseId);
      if (!vars?.checks) throw new Error('Missing checks: ' + caseId);
      result.js = assert(row.response.output, {
        vars,
        providerResponse: row.response,
      });
      result.status = 'scored';
    } catch (error) {
      result.status = 'unscorable';
      result.reason = error.message;
    }
    return result;
  });
}
export function merge(results, field, rows) {
  const pending = new Map(results.map((r) => [key(r), r]));
  for (const row of rows) {
    const id = key(row),
      result = pending.get(id);
    if (
      !result ||
      typeof row.pass !== 'boolean' ||
      (field !== 'review' && !row.reason?.trim())
    )
      throw new Error('Invalid or duplicate ' + field + ' review: ' + id);
    result[field] = row;
    pending.delete(id);
  }
  if (pending.size)
    throw new Error(
      'Missing ' + field + ' reviews: ' + [...pending.keys()].join(', '),
    );
}
export function currentCriteria() {
  const yaml = (file) =>
    parse(
      readFileSync(new URL('../../promptfoo/' + file, import.meta.url), 'utf8'),
    );
  const cases = new Map();
  for (const [suite, ids] of Object.entries(targeted)) {
    for (const path of yaml(suite + '.yaml').tests) {
      const file = path.slice('file://'.length);
      for (const { description, vars } of yaml(file)) {
        const id = description.split(' ')[0];
        if (!ids.includes(id)) continue;
        if (cases.has(id)) throw new Error('Duplicate case ' + id);
        const criterion = vars.criterion.startsWith('file://')
          ? readFileSync(
              new URL(
                vars.criterion.slice(7),
                new URL('../../promptfoo/', import.meta.url),
              ),
              'utf8',
            ).trim()
          : vars.criterion;
        cases.set(id, {
          ...vars,
          criterion,
          ...(vars.material?.startsWith('file://') && {
            material: readFileSync(
              new URL(
                vars.material.slice(7),
                new URL('../../promptfoo/', import.meta.url),
              ),
              'utf8',
            ).trim(),
          }),
        });
      }
    }
  }
  return cases;
}
export async function replay({
  archive,
  output,
  human,
  judge,
  authorize,
  signal,
}) {
  const trials = readArchive(archive);
  const { default: assert } = await import(
    '../../dist/promptfoo/sensorAssert.js'
  );
  const criteria = currentCriteria();
  const results = compare(trials, assert, criteria);
  const invalid = results.filter((r) => r.status !== 'scored');
  const flips = results
    .filter((r) => r.js && r.js.pass !== r.original.js.pass)
    .map(key);
  if (human) {
    const reviews = JSON.parse(readFileSync(human, 'utf8'));
    validateReviews(trials, reviews);
    merge(results, 'review', reviews);
    for (const result of results) {
      const review = result.review;
      result.human = review.source ? (review.adjudication ?? null) : review;
    }
  }
  if (judge) {
    if (!authorize || invalid.length)
      throw new Error(
        'Fixed-answer judging requires explicit approval and complete evidence',
      );
    const { replayEcho } = await import('./echo.mjs');
    const inputs = trials.map(({ suite, caseId, repeatIndex, row }) => {
      const { request, turns, material } = criteria.get(caseId);
      const { criterion } = criteria.get(caseId);
      return {
        suite,
        caseId,
        repeatIndex,
        request,
        turns,
        criterion,
        material,
        answer: row.response.output,
      };
    });
    merge(
      results,
      'judge',
      await replayEcho(inputs, {
        outputDir: resolve(judge),
        baseUrl: process.env.OPENAI_API_BASE_URL,
        apiKey: process.env.OPENAI_API_KEY,
        authorized: true,
        signal,
      }),
    );
  }
  const summary = {
    trials: results.length,
    unscorable: invalid.map(key),
    jsFailures: results.filter((r) => r.js?.pass === false).map(key),
    flips,
    ...(human && {
      originalJudgeErrors: judgeErrors(results, 'original'),
      currentJudgeErrors: judgeErrors(results, 'current'),
    }),
    toolFailures: results
      .flatMap((r) => r.calls ?? [])
      .filter((c) => c.status === 'failed').length,
  };
  writeFileSync(output, JSON.stringify({ summary, results }, null, 2), {
    flag: 'wx',
    mode: 0o600,
  });
  console.log(JSON.stringify(summary));
  if (invalid.length) throw new Error('Incomplete evidence');
  return results;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { values } = parseArgs({
    options: {
      archive: { type: 'string' },
      output: { type: 'string' },
      human: { type: 'string' },
      judge: { type: 'string' },
      authorize: { type: 'boolean' },
    },
  });
  if (!values.archive || !values.output)
    throw new Error('Expected --archive DIR --output NEW_FILE');
  await replay(values);
}
