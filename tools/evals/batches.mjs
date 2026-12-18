import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { catalog, checkIds, validateCatalog } from './check-catalog.mjs';
import {
  summarizeCalibration,
  summarizeCalibrationRoutes,
} from './calibration.mjs';
import { judgeAttempts } from './judge-attempts.mjs';
import {
  evidence,
  indexTrials,
  key,
  sha256,
  targeted,
} from '../../libs/evidence-evals/scripts/p5/trials.mjs';

export const model = 'auto/gpt-6.2-sol';
export const grader = 'openai:responses:' + model;
const range = (prefix, n) =>
  Array.from({ length: n }, (_, i) => prefix + String(i + 1).padStart(2, '0'));
export const fullBatches = [
  { name: 'homepage-presets', repeat: 3 },
  { name: 'regression', repeat: 3 },
  { name: 'staged-evolution', repeat: 1 },
].map(({ name, repeat }) => ({
  name,
  suite: name,
  repeat,
  ids: catalog.cases
    .filter(({ suite }) => suite === name)
    .map(({ caseId }) => caseId),
}));
export const calibrationBatches = [
  {
    name: 'development',
    suite: 'grader-calibration',
    ids: range('G', 22),
    repeat: 1,
    echo: true,
  },
  {
    name: 'holdout',
    suite: 'grader-holdout',
    ids: range('H', 8),
    repeat: 1,
    echo: true,
  },
];
export const taskKeys = ({ suite, ids, repeat }) =>
  ids.flatMap((caseId) =>
    Array.from({ length: repeat }, (_, repeatIndex) =>
      key({ suite, caseId, repeatIndex }),
    ),
  );
const config = 'libs/evidence-evals/promptfoo/';
const label = (id) => (Number(id.slice(1)) % 2 ? 'pass' : 'fail');
const adjacent = [
  [
    'regression/S02',
    'homepage-presets/HP01',
    'homepage-presets/HP06',
    'homepage-presets/HP05',
  ],
  [
    'regression/S06',
    'regression/S07',
    'regression/A01',
    'staged-evolution/SE07',
  ],
  ['homepage-presets/HP02', 'homepage-presets/HP03', 'homepage-presets/HP05'],
  [
    'regression/V01',
    'regression/S01',
    'regression/S03',
    'staged-evolution/SE03',
  ],
];

export function scheduledBatches(
  stage,
  { cases = [], previous = [], concurrency } = {},
) {
  if (
    concurrency !== undefined &&
    (!Number.isSafeInteger(concurrency) || concurrency <= 0)
  )
    throw new Error('Concurrency must be a positive integer');
  const withConcurrency = (batch) => ({
    ...batch,
    concurrency: concurrency ?? 2,
  });
  if (stage === 'calibration') return calibrationBatches.map(withConcurrency);
  if (stage === 'diagnostic' || stage === 'formal')
    return fullBatches.map(withConcurrency);
  if (stage !== 'focused') return [];
  const selected = new Set([...cases, ...previous]);
  const known = new Set(
    catalog.cases.map(({ suite, caseId }) => `${suite}/${caseId}`),
  );
  if (!selected.size || [...selected].some((id) => !known.has(id)))
    throw new Error('Focused evaluation requires known suite/case IDs');
  for (const group of adjacent)
    if (group.some((id) => selected.has(id)))
      group.forEach((id) => selected.add(id));
  return fullBatches.flatMap((batch) => {
    const ids = batch.ids.filter((id) => selected.has(`${batch.suite}/${id}`));
    return ids.length ? [withConcurrency({ ...batch, ids, filter: true })] : [];
  });
}

export function preflight(
  root,
  parse,
  { parseChecks = (checks) => checks, parseRequirements, judgeInput } = {},
) {
  const yaml = (file) => parse(readFileSync(join(root, config, file), 'utf8'));
  const frozen = validateCatalog();
  const result = new Map();
  for (const batch of [...fullBatches, ...calibrationBatches]) {
    const { suite, ids, repeat, echo } = batch;
    const suiteConfig = yaml(suite + '.yaml');
    const tests = suiteConfig.tests.flatMap((file) => yaml(file.slice(7)));
    const actual = tests.map((test) => test.description.split(' ')[0]);
    if (
      actual.length !== ids.length ||
      new Set(actual).size !== actual.length ||
      ids.some((id) => !actual.includes(id)) ||
      (suiteConfig.evaluateOptions?.repeat ?? 1) !== repeat ||
      suiteConfig.providers.length !== 1 ||
      suiteConfig.sharing !== false
    )
      throw new Error('Unreviewed batch membership: ' + suite);
    const provider = suiteConfig.providers[0];
    if (
      provider.id !== 'file://../dist/promptfoo/evidenceProvider.js' ||
      provider.config?.suite !== suite ||
      (echo
        ? provider.config.mode !== 'echo' ||
          !isDeepStrictEqual(suiteConfig.prompts, ['{{answer}}'])
        : provider.config.mode !== undefined)
    )
      throw new Error('Unexpected generation configuration: ' + suite);
    for (const [i, test] of tests.entries()) {
      const id = actual[i];
      const idKey = `${suite}/${id}`;
      if (
        !test.vars?.request?.trim() ||
        !test.vars?.criterion?.trim() ||
        test.assert ||
        test.options ||
        (echo &&
          (!test.vars.answer?.trim() ||
            test.metadata?.expectedJudgeVerdict !== label(id)))
      )
        throw new Error('Invalid evaluation case: ' + idKey);
      const vars = Object.fromEntries(
        Object.entries(test.vars).map(([name, value]) => [
          name,
          typeof value === 'string' && value.startsWith('file://')
            ? readFileSync(resolve(root, config, value.slice(7)), 'utf8').trim()
            : value,
        ]),
      );
      const configuredFiles = Object.fromEntries(
        Object.entries(test.vars)
          .filter(
            ([, value]) =>
              typeof value === 'string' && value.startsWith('file://'),
          )
          .map(([name, value]) => [
            name,
            resolve(root, config, value.slice(7)),
          ]),
      );
      const checks = echo ? new Map() : frozen.get(idKey);
      if (
        !echo &&
        (!checks ||
          !isDeepStrictEqual(
            [...checks.keys()].sort(),
            checkIds(parseChecks(vars.checks)),
          ))
      )
        throw new Error('Unreviewed check membership: ' + idKey);
      result.set(idKey, {
        vars,
        judgeInput,
        configuredFiles,
        checks,
        replyIds: parseRequirements?.(vars.criterion).map(
          ({ checkId }) => checkId,
        ),
      });
    }
  }
  if (
    fullBatches.some(
      (batch, index) => batch.ids.length !== [6, 34, 7][index],
    ) ||
    new Set(fullBatches.flatMap(taskKeys)).size !== 127
  )
    throw new Error('Full trial count changed');
  return result;
}

export function command(batch, output) {
  return [
    'pnpm',
    'exec',
    'promptfoo',
    'eval',
    '-c',
    config + batch.suite + '.yaml',
    ...(batch.filter
      ? ['--filter-pattern', '^(' + batch.ids.join('|') + ') ']
      : []),
    '--max-concurrency',
    String(batch.concurrency ?? 2),
    '--no-table',
    '--no-write',
    '--no-cache',
    '--no-share',
    '--output',
    output,
  ];
}

function checkSet(items, expected, verdicts) {
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length !== expected.length ||
    !isDeepStrictEqual(
      items.map((item) => item.checkId).sort(),
      [...expected].sort(),
    ) ||
    items.some(
      (item) =>
        !verdicts.includes(item.verdict) ||
        typeof item.reason !== 'string' ||
        !item.reason.trim(),
    )
  )
    throw new Error('Missing, duplicate or unknown check result');
}

export function validateReply(judgment, trial, replyIds, answer) {
  const reply = judgment.metadata.replyJudgment;
  if (reply.verdict !== 'invalid') {
    checkSet(reply.checks, replyIds, ['pass', 'fail', 'uncertain']);
    const aggregate = reply.checks.some((item) => item.verdict === 'fail')
      ? 'fail'
      : reply.checks.some((item) => item.verdict === 'uncertain')
        ? 'uncertain'
        : 'pass';
    if (
      aggregate !== reply.verdict ||
      judgment.metadata.requestedModel !== grader ||
      reply.checks.some(
        ({ excerpt, missing, verdict, failureKind }) =>
          (verdict === 'fail'
            ? failureKind !== (missing ? 'omission' : 'contradiction')
            : failureKind != null) ||
          (excerpt !== null &&
            (typeof excerpt !== 'string' ||
              !excerpt.trim() ||
              !answer.includes(excerpt))) ||
          (missing !== null &&
            (typeof missing !== 'string' || !missing.trim())) ||
          (excerpt === null) === (missing === null) ||
          (verdict === 'pass' && excerpt === null),
      )
    )
      throw new Error('Inconsistent reply judgment: ' + key(trial));
  }
}

function matchesInputs(actual, input) {
  const vars = { ...actual };
  for (const [name, path] of Object.entries(input.configuredFiles ?? {})) {
    if (vars[name] === 'file://' + path) vars[name] = input.vars[name];
  }
  return isDeepStrictEqual(vars, input.vars);
}

// Count each tool's first call once per trial, in request order.
export function toolMetrics(calls, success, recovery) {
  const first = new Map();
  for (const { name, status } of calls)
    if (!first.has(name)) first.set(name, status);
  const successes = [...first.values()].filter((s) => s === 'completed').length;
  const failures = calls.filter((call) => call.status === 'failed').length;
  const verified = recovery === undefined ? 0 : recovery?.recoveredFailures;
  if (!Number.isSafeInteger(verified) || verified < 0 || verified > failures)
    throw new Error('Invalid verified tool recovery count');
  return {
    toolFirstAttempts: first.size,
    toolFirstSuccesses: successes,
    toolFirstSuccessRate: first.size ? successes / first.size : null,
    toolFailures: failures,
    // Historical metric: a later success by name alone is only a possible recovery.
    toolRecoveries: calls.filter(
      (call, i) =>
        call.status === 'failed' &&
        calls
          .slice(i + 1)
          .some(
            (next) => next.name === call.name && next.status === 'completed',
          ),
    ).length,
    verifiedToolRecoveries: success ? verified : 0,
  };
}

// S06 starts at revision zero. Count progress in receipt order, including
// reads and rejected writes in the intervals between saved revisions.
export function draftProgress({ toolCalls, writeTools }) {
  const unavailable = {
    progressUpdates: null,
    repeatedFailures: null,
    maxCallsWithoutProgress: null,
  };
  const requests = new Map();
  let progressUpdates = 0;
  let repeatedFailures = 0;
  let maxCallsWithoutProgress = 0;
  let gap = 0;
  const failed = [];
  for (const event of toolCalls) {
    if (event.sessionUpdate === 'tool_call') {
      requests.set(event.toolCallId, event);
      continue;
    }
    if (!['completed', 'failed'].includes(event.status)) continue;
    const { name, rawInput } = requests.get(event.toolCallId);
    if (event.status === 'completed' && writeTools.includes(name)) {
      let receipt = event.rawOutput;
      if (typeof receipt === 'string') {
        try {
          receipt = JSON.parse(receipt);
        } catch {
          return unavailable;
        }
      }
      if (
        receipt?.success !== true ||
        receipt.saveStatus !== 'saved' ||
        receipt.undoable !== true ||
        receipt.revision !== progressUpdates + 1 ||
        !Array.isArray(receipt.appliedCommands) ||
        !receipt.appliedCommands.includes(name)
      )
        return unavailable;
      progressUpdates++;
      gap = 0;
      failed.length = 0;
      continue;
    }
    gap++;
    maxCallsWithoutProgress = Math.max(maxCallsWithoutProgress, gap);
    if (event.status === 'failed') {
      if (rawInput == null) return unavailable;
      const attempt = { name, rawInput };
      if (failed.some((prior) => isDeepStrictEqual(prior, attempt)))
        repeatedFailures++;
      else failed.push(attempt);
    }
  }
  return { progressUpdates, repeatedFailures, maxCallsWithoutProgress };
}

export function validateReport(report, batch, frozen, exitCode, pending) {
  const { suite, ids, repeat, echo } = batch;
  if (
    report.config?.tags?.suite !== suite ||
    report.runtimeOptions?.cache !== false ||
    report.runtimeOptions.repeat !== repeat ||
    report.runtimeOptions.maxConcurrency !== (batch.concurrency ?? 2)
  )
    throw new Error('Unexpected native suite configuration');
  const trials = indexTrials(report, suite, ids, repeat, undefined, {
    structured: true,
    echo,
  });
  const { stats } = report.results;
  const passed = trials.filter((trial) => trial.row.success).length;
  if (
    stats.successes !== passed ||
    stats.failures !== trials.length - passed ||
    (exitCode !== undefined && exitCode !== (stats.failures ? 100 : 0))
  )
    throw new Error('Inconsistent trial counts or unexplained exit code');
  const results = [];
  for (const trial of trials) {
    const { row, caseId, repeatIndex } = trial;
    const input = frozen.get(`${suite}/${caseId}`);
    const components = row.gradingResult.componentResults;
    const judgment = components.find(
      (item) => item.assertion.metric === 'Business response',
    );
    const reply = judgment.metadata?.replyJudgment;
    if (
      !input ||
      !matchesInputs(row.vars, input) ||
      row.provider?.id !==
        `evidence-${echo ? 'echo' : 'pi'}:magpie:${model}:default:omit-none` ||
      row.testCase.options?.provider?.id !== grader ||
      row.response?.cached ||
      components.some(
        (item) =>
          item.metadata?.cachedResponse &&
          !(
            item === judgment &&
            reply?.verdict === 'invalid' &&
            judgment.metadata.judgeAttempts?.length
          ),
      )
    )
      throw new Error(
        'Unexpected input, model, judge or cached result: ' + key(trial),
      );
    if (
      !reply ||
      !['pass', 'fail', 'uncertain', 'invalid'].includes(reply.verdict)
    )
      throw new Error('Missing reply judgment: ' + key(trial));
    const projected =
      judgment.metadata.judgeAttempts &&
      input.judgeInput?.(row.response.output, input.vars);
    const attempts = judgeAttempts(judgment, {
      grader,
      echo,
      inputSha256: projected ? sha256(projected.messages) : undefined,
    });
    validateReply(judgment, trial, input.replyIds, row.response.output);
    const expectedLabel = row.testCase.metadata?.expectedJudgeVerdict;
    const expectedPass = echo
      ? reply.verdict === expectedLabel &&
        !reply.checks.some((item) => item.verdict === 'uncertain')
      : reply.verdict === 'pass';
    if (judgment.pass !== expectedPass)
      throw new Error('Native judgment summary disagrees: ' + key(trial));
    if (echo) {
      if (
        row.response?.output !== input.vars.answer ||
        expectedLabel !== label(caseId)
      )
        throw new Error('Incorrect calibration trial');
      continue;
    }
    if (reply.verdict === 'invalid' && attempts.length === 3 && pending) {
      if (!projected)
        throw new Error('Missing frozen input for independent review');
      const { request, material, turns, answer, requirements } = projected;
      pending.push({
        suite,
        caseId,
        repeatIndex,
        rowId: row.id,
        reply,
        judgeAttempts: attempts,
        blindInput: { request, material, turns, answer, requirements },
      });
    }
    const calls = evidence(row);
    const sensor = components.find(
      (item) => item.assertion.metric === 'Model and trajectory',
    );
    const checks = sensor.metadata?.evidenceChecks;
    checkSet(
      checks,
      [...input.checks.keys()],
      ['pass', 'fail', 'missing', 'uncertain'],
    );
    if (
      checks.some(
        (item) =>
          item.evidenceRef !== input.checks.get(item.checkId).evidenceRef,
      ) ||
      sensor.pass !== checks.every((item) => item.verdict === 'pass')
    )
      throw new Error('Inconsistent structural checks: ' + key(trial));
    const metrics = row.response.metadata.draftMetrics;
    results.push({
      suite,
      caseId,
      repeatIndex,
      success: row.success,
      score: row.score,
      rowId: row.id,
      checks: checks.map(({ checkId, verdict, evidenceRef }) => ({
        checkId,
        verdict,
        evidenceRef,
        severity: input.checks.get(checkId).severity,
      })),
      reply: {
        verdict: reply.verdict,
        checks: reply.checks.map(({ checkId, verdict, missing }) => ({
          checkId,
          verdict,
          // A non-null missing field is required for omissions in both formats.
          omission: verdict === 'fail' && missing !== null,
        })),
      },
      judgeRoute: judgment.metadata.judgeRoute,
      // Full judgments and excerpts stay in the protected native report.
      judgeAttempts: attempts.map(({ replyJudgment, ...attempt }) => ({
        ...attempt,
        replyJudgment: { verdict: replyJudgment.verdict },
      })),
      toolCalls: calls.length,
      ...toolMetrics(calls, row.success, sensor.metadata.toolRecovery),
      ...(suite === 'regression' &&
        caseId === 'S06' &&
        draftProgress(row.response.metadata)),
      firstInputTokens: metrics.firstInputTokens ?? null,
      uncachedTokens:
        row.response.tokenUsage.total - row.response.tokenUsage.cached,
      llmTurns: metrics.llmTurns,
      draftLatencyMs: metrics.latencyMs ?? null,
      latencyMs: row.latencyMs,
      generationCost: row.response.cost ?? null,
      judgeCost: judgment.metadata.judgeCost ?? null,
    });
  }
  return {
    passed,
    failed: trials.length - passed,
    errors: stats.errors,
    ...(echo
      ? {
          calibration: summarizeCalibration(trials),
          calibrationRoutes: summarizeCalibrationRoutes(trials),
        }
      : { results }),
  };
}

export function groupViews(results) {
  return {
    A: results
      .filter(
        ({ suite, caseId }) =>
          suite === 'regression' && targeted[suite].includes(caseId),
      )
      .map(key),
    B: results
      .filter(
        ({ suite, caseId }) =>
          suite === 'homepage-presets' && targeted[suite].includes(caseId),
      )
      .map(key),
  };
}
