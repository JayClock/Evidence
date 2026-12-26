import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import {
  openSync,
  closeSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  renameSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import {
  containedPath,
  homepagePresetsFile,
  materialFiles,
} from '../p5/inputs.mjs';
import {
  groupViews,
  scheduledBatches,
  taskKeys,
  command,
  grader,
  model,
  preflight,
  validateReport,
} from './batches.mjs';
import { key, sha256, readArchive } from '../p5/trials.mjs';

import {
  judgeFingerprint,
  calibrationCoverage,
  calibrationEvidence,
  calibrationRoutes,
  requireCompleteCoverage,
  sameRoute,
  verifyCalibration,
  verifyRound,
} from './calibration.mjs';
import {
  decideGate,
  reviewIndex,
  trialRoutesMatch,
  usage,
  validatePolicy,
} from './policy.mjs';
import {
  applyBlindReview,
  prepareBlindReview,
  collectBlindReview,
} from './blind-review.mjs';
import { judgeAttempts, judgeReliability } from './judge-attempts.mjs';
const engineeringProjects = [
  'evidence-schema',
  'evidence-delivery-contracts',
  'evidence-cel',
  'evidence-model-core',
  'evidence-model-session',
  'evidence-fulfillment',
  'evidence-api',
  'evidence-acceptance-compiler',
  'evidence-sensors',
  'evidence-mcp',
  'evidence-agent',
  'evidence-evals',
  'evidence-delivery-pipeline',
  'cli',
];
const projectRoot = (name) => (name === 'cli' ? 'apps/cli' : `libs/${name}`);
const evaluation = 'libs/evidence-evals';
const promptfooInputs = [`${evaluation}/promptfoo`, homepagePresetsFile];
const fixtureIds = [
  'agreement',
  'catalog',
  'renewal',
  'renovation',
  'settlement',
  'subscription',
];
const fixturePaths = [
  ...fixtureIds.map((id) => `${evaluation}/tests/fixtures/${id}.json`),
  ...materialFiles.map((file) => `${evaluation}/promptfoo/${file}`),
].sort();
const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  }).trim();
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const scripts = `${evaluation}/scripts/p5`;
const release = `${evaluation}/scripts/release`;
const now = () => new Date().toISOString();
class Invalid extends Error {}
class Blocked extends Error {}
export function checkRevision(root, rev) {
  if (
    git(root, 'rev-parse', 'HEAD') !== rev ||
    git(root, 'status', '--porcelain')
  )
    throw new Invalid('Verification checkout changed');
}
function digestTree(root, dirs) {
  const hash = createHash('sha256');
  function collect(dir, files) {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const file = join(dir, entry.name);
      if (entry.isDirectory()) collect(file, files);
      else if (entry.isFile()) files.push(file);
    }
  }
  for (const dir of dirs) {
    const files = [];
    if (statSync(join(root, dir)).isDirectory()) collect(dir, files);
    else files.push(dir);
    for (const file of files.sort()) {
      hash.update(
        JSON.stringify([file, sha256(readFileSync(join(root, file)))]),
      );
    }
  }
  return hash.digest('hex');
}
export function fixtureDigest(root) {
  for (const path of fixturePaths) {
    const file = containedPath(root, path);
    if (!statSync(file).isFile())
      throw new Invalid(`Expected an eval input file: ${path}`);
  }
  return digestTree(root, fixturePaths);
}
export function snapshot(root, revision, extra = []) {
  checkRevision(root, revision);
  const builds = engineeringProjects.map((name) => `${projectRoot(name)}/dist`);
  return {
    lock: sha256(readFileSync(join(root, 'pnpm-lock.yaml'))),
    promptfoo: digestTree(root, promptfooInputs),
    fixtures: fixtureDigest(root),
    build: digestTree(root, builds),
    external: extra.map((path) => sha256(readFileSync(path))),
  };
}
export function affectedEngineeringTests(root, revision, base, env) {
  if (!/^[0-9a-f]{40}$/.test(base)) return null;
  try {
    const parents = git(root, 'rev-list', '--parents', '-n', '1', revision)
      .split(' ')
      .slice(1);
    if (parents.length !== 2 || parents[0] !== base) return null;

    // Shared inputs and changes outside these project roots require the full run.
    const changed = execFileSync(
      'git',
      ['diff', '--name-only', '--no-renames', '-z', base, revision],
      { cwd: root, encoding: 'utf8' },
    )
      .split('\0')
      .filter(Boolean);
    const owners = new Set();
    for (const file of changed) {
      const owner = engineeringProjects.find((name) =>
        file.startsWith(`${projectRoot(name)}/`),
      );
      if (!owner || file.startsWith('libs/evidence-model-core/tests/fixtures/'))
        return null;
      owners.add(owner);
    }

    const affected = JSON.parse(
      execFileSync(
        'pnpm',
        [
          'nx',
          'show',
          'projects',
          '--affected',
          '--withTarget=test',
          `--base=${base}`,
          `--head=${revision}`,
          '--json',
        ],
        { cwd: root, encoding: 'utf8', env, timeout: 60_000 },
      ),
    );
    if (
      !Array.isArray(affected) ||
      affected.some((name) => typeof name !== 'string') ||
      [...owners].some((name) => !affected.includes(name))
    )
      return null;
    return engineeringProjects.filter(
      (name) => name === 'evidence-evals' || affected.includes(name),
    );
  } catch {
    // An unavailable Git comparison or Nx scope leaves the full gate in place.
    return null;
  }
}

export function isolated(root, revision, worktree) {
  if (!/^[0-9a-f]{40}$/.test(revision))
    throw new Invalid('Supply a full revision SHA');
  if (worktree) {
    if (
      existsSync(worktree) ||
      !relative(root, worktree).startsWith('..' + sep)
    )
      throw new Invalid('Expected a new worktree outside the repository');
    git(root, 'worktree', 'add', '--detach', worktree, revision);
  }
  checkRevision(worktree ?? root, revision);
  return worktree ?? root;
}
export function journal(dir, revision, stage, signal) {
  mkdirSync(dir, { mode: 0o700 });
  const status = {
    runId: randomUUID(),
    stage,
    revision,
    startedAt: now(),
    finishedAt: null,
    model: { provider: 'magpie', id: model, thinking: 'default' },
    grader,
    inputDigests: null,
    batches: [],
    gate: 'running',
  };
  const save = () => {
    const file = join(dir, 'status.json');
    writeFileSync(file + '.tmp', JSON.stringify(status, null, 2), {
      mode: 0o600,
    });
    renameSync(file + '.tmp', file);
  };
  save();
  async function execute(name, cwd, args, env, check) {
    signal.throwIfAborted();
    check();
    const item = {
      name,
      startedAt: now(),
      exitCode: null,
      counts: null,
      log: name + '.log',
    };
    status.batches.push(item);
    save();
    const fd = openSync(join(dir, item.log), 'wx', 0o600);
    try {
      const child = spawn(args[0], args.slice(1), {
        cwd,
        env,
        detached: true,
        stdio: ['ignore', fd, fd],
      });
      let forceStop;
      const kill = (signal) => {
        if (!child.pid) return;
        try {
          process.kill(-child.pid, signal);
        } catch (error) {
          if (error.code !== 'ESRCH') throw error;
        }
      };
      const stop = () => {
        kill('SIGTERM');
        forceStop = setTimeout(() => kill('SIGKILL'), 5_000).unref();
      };
      signal.addEventListener('abort', stop, { once: true });
      if (signal.aborted) stop();
      try {
        [item.exitCode, item.signal] = await once(child, 'close');
      } catch (error) {
        item.executionError = error.code ?? error.name;
      } finally {
        signal.removeEventListener('abort', stop);
        clearTimeout(forceStop);
      }
    } finally {
      closeSync(fd);
      item.finishedAt = now();
      save();
    }
    signal.throwIfAborted();
    check();
    return item;
  }
  async function batch(name, cwd, args, env, check, inspect) {
    const item = await execute(name, cwd, args, env, check);
    if (item.signal || item.executionError || item.exitCode !== 0)
      throw new Error('Failed engineering batch: ' + name);
    if (inspect) inspect(item);
    save();
    return item;
  }
  async function run(fn) {
    try {
      const outcome = await fn(batch, status, execute, save);
      signal.throwIfAborted();
      status.gate = outcome ?? 'completed';
    } catch (error) {
      status.gate = signal.aborted
        ? 'interrupted'
        : error instanceof Invalid
          ? 'invalid'
          : error instanceof Blocked
            ? 'blocked'
            : 'failed';
      status.reason = error.message;
      throw error;
    } finally {
      status.finishedAt = now();
      save();
    }
  }
  return { run, status };
}
// A single requested model alias may resolve to different backends within a batch.
// Keep only model identifiers and usage in the journal, never entire HTTP headers.
export function judgeUsage(report, receipts) {
  const routes = new Map();
  const trials = [];
  const echo = ['grader-calibration', 'grader-holdout'].includes(
    report.config?.tags?.suite,
  );
  for (const row of report.results.results) {
    const grade = row.gradingResult?.componentResults?.find(
      (component) => component.assertion?.metric === 'Business response',
    );
    if (!grade) continue;
    const attempts = judgeAttempts(grade, { grader, echo });
    trials.push({ judgeAttempts: attempts });
    for (const { judgeRoute, tokensUsed } of attempts) {
      const { provider = null, model = null, version = null } = judgeRoute;
      const id = JSON.stringify([provider, model, version]);
      const usage = routes.get(id) ?? {
        provider,
        model,
        version,
        judgments: 0,
        tokens: 0,
      };
      usage.judgments++;
      if (usage.tokens !== null && Number.isFinite(tokensUsed?.total))
        usage.tokens += tokensUsed.total;
      else usage.tokens = null;
      routes.set(id, usage);
    }
  }
  const totals = [...routes.values()].map((route) => route.tokens);
  return {
    ...judgeReliability(trials, receipts),
    tokens:
      totals.length && totals.every(Number.isFinite)
        ? totals.reduce((a, b) => a + b, 0)
        : null,
    routes: [...routes.values()],
  };
}
export function inspectReport(file, batch, frozen, pending = [], receipts) {
  return (item) => {
    item.report = basename(file);
    const raw = readFileSync(file);
    item.sha256 = sha256(raw);
    const report = JSON.parse(raw);
    const stats = report.results?.stats;
    if (stats)
      item.counts = {
        passed: stats.successes ?? null,
        failed: stats.failures ?? null,
        errors: stats.errors ?? null,
      };
    item.judgeUsage = judgeUsage(report, receipts);
    const toReview = [];
    const { results, calibration, calibrationRoutes, ...counts } =
      validateReport(report, batch, frozen, item.exitCode, toReview);
    item.counts = counts;
    item.results = results;
    item.calibration = calibration;
    item.calibrationRoutes = calibrationRoutes;
    pending.push(
      ...toReview.map((trial) => ({ ...trial, reportSha256: item.sha256 })),
    );
  };
}
export function approvedConfig(options, environment = process.env) {
  const {
    EVIDENCE_PI_AGENT_DIR: dir,
    OPENAI_API_BASE_URL: url,
    OPENAI_API_KEY: apiKey,
  } = environment;
  if (
    !options.authorize ||
    !options.budget?.trim() ||
    !apiKey ||
    !url ||
    (options.stage !== 'calibration' && !dir)
  )
    throw new Blocked(
      'Model access requires explicit approval, budget and pinned configuration',
    );
  const endpoint = new URL(url);
  // A local Magpie installation exposes an OpenAI-compatible loopback API.
  // Require its pinned model catalog before sending authenticated HTTP.
  const localMagpie =
    endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && dir;
  if (
    (endpoint.protocol !== 'https:' && !localMagpie) ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash
  )
    throw new Invalid('Invalid reference endpoint');
  const env = {
    EVIDENCE_EVAL_PROVIDER: 'magpie',
    EVIDENCE_EVAL_MODEL: model,
    EVIDENCE_EVAL_GRADER: grader,
    OPENAI_API_BASE_URL: url,
    OPENAI_API_KEY: apiKey,
  };
  if (options.stage === 'calibration' && !localMagpie) return { env };
  const file = resolve(dir, 'models.json');
  const provider = json(file).providers?.magpie;
  const reference = provider?.models?.find((m) => m.id === model);
  if (
    provider?.baseUrl !== url ||
    !reference ||
    (reference.api ?? provider.api) !== 'openai-responses'
  )
    throw new Invalid('Reference model unavailable or endpoint mismatch');
  if (localMagpie) {
    env.EVIDENCE_EVAL_MAGPIE_USAGE = '1';
    const caller = environment.EVIDENCE_EVAL_MAGPIE_CALLER_SHA256;
    if (caller !== undefined) {
      if (!/^[a-f0-9]{64}$/u.test(caller))
        throw new Invalid('Invalid Magpie caller digest');
      env.EVIDENCE_EVAL_MAGPIE_CALLER_SHA256 = caller;
    }
  }
  if (options.stage === 'calibration') return { file, env };
  return {
    file,
    env: {
      EVIDENCE_PI_AGENT_DIR: resolve(dir),
      ...env,
      EVIDENCE_EVAL_API_KEY: apiKey,
    },
  };
}
export async function runSuites({
  specs,
  dir,
  status,
  execute,
  root,
  env,
  check,
  frozen,
  save,
  stopAfterBatch,
  progress = status,
  receipts = new Set(),
}) {
  const expected = specs.flatMap(taskKeys);
  const completed = new Set();
  const pending = [];
  progress.expectedTasks = expected.length;
  progress.unexecuted = expected;
  const collected = () =>
    status.batches.flatMap((item) =>
      (item.results ?? []).map((trial) => ({
        ...trial,
        report: item.report,
        reportSha256: item.sha256,
      })),
    );
  for (const spec of specs) {
    const file = join(dir, spec.name + '.json');
    const item = await execute(
      spec.name,
      root,
      command(spec, file),
      env,
      check,
    );
    try {
      if (
        item.signal ||
        item.executionError ||
        ![0, 100].includes(item.exitCode)
      )
        throw new Error('Evaluation subprocess failed');
      inspectReport(file, spec, frozen, pending, receipts)(item);
    } catch (error) {
      item.invalid = error.message;
    }
    if (item.results || item.calibration)
      for (const id of taskKeys(spec)) completed.add(id);
    progress.unexecuted = expected.filter((id) => !completed.has(id));
    save();
    if (item.invalid && (spec.echo || status.stage === 'formal'))
      throw new Invalid(spec.name + ': ' + item.invalid);
    const stop = stopAfterBatch?.(collected());
    if (stop) {
      status.stopped = stop;
      save();
      break;
    }
  }
  if (pending.length) {
    status.pendingBlindReviews = prepareBlindReview(
      pending,
      join(dir, 'blind-review'),
    );
    save();
  }
  return collected();
}

// Calibration shares the run ID, checkout, frozen inputs and budget with this
// business round. A prior approval limits the routes but cannot replace it.
function assertApprovedRoutes(routes, approved) {
  const allowed = calibrationRoutes(approved);
  if (
    routes.some(
      (route) => !allowed.some((candidate) => sameRoute(route, candidate)),
    )
  )
    throw new Error('New judge route requires calibration review');
}

function assessRound(status, approval) {
  const evidence = calibrationEvidence(status);
  status.calibrationEvidence = evidence;
  const batches = status.batches.filter((item) => item.calibration);
  const knownCost = batches.reduce(
    (total, item) => total + item.judgeUsage.knownCost,
    0,
  );
  const missingCosts = batches.reduce(
    (total, item) => total + item.judgeUsage.missingCosts,
    0,
  );
  const round = {
    runId: status.runId,
    fingerprint: status.judgeFingerprint,
    routes: [],
    coverage: [],
    knownCost,
    missingCosts,
    judgeCost: missingCosts ? null : knownCost,
    gate: 'completed',
  };
  try {
    verifyRound(evidence, status.judgeFingerprint);
    round.routes = calibrationRoutes(evidence);
    round.coverage = calibrationCoverage(evidence);
    if (approval) assertApprovedRoutes(round.routes, approval);
    if (status.stage === 'formal' || status.stage === 'calibration')
      requireCompleteCoverage(round);
  } catch (error) {
    round.gate = batches.some((item) => item.calibration.invalid)
      ? 'invalid'
      : batches.some((item) => item.counts.failed)
        ? 'failed'
        : 'blocked';
    round.reason = error.message;
  }
  return round;
}

export async function runControlledRound(context, eligibility) {
  const receipts = new Set();
  const { status, specs, save } = context;
  const { policy, approval } = eligibility;
  const standalone = status.stage === 'calibration';
  const calibrationSpecs = scheduledBatches('calibration', {
    concurrency: specs[0].concurrency,
  });
  status.expectedTasks = specs.flatMap(taskKeys).length;
  status.unexecuted = specs.flatMap(taskKeys);
  if (!standalone) status.calibrationProgress = {};
  await runSuites({
    ...context,
    receipts,
    specs: calibrationSpecs,
    progress: standalone ? status : status.calibrationProgress,
  });
  const round = assessRound(status, approval);
  status.roundCalibration = round;
  save();
  function checkReports() {
    for (const { name } of calibrationSpecs) {
      const bytes = readFileSync(join(context.dir, name + '.json'));
      if (sha256(bytes) !== status.calibrationEvidence[name].sha256)
        throw new Invalid('Calibration report changed: ' + name);
    }
  }
  checkReports();
  if (standalone) return round.gate;
  const formal = status.stage === 'formal';
  if (formal) {
    if (!approval || !policy)
      throw new Blocked('Missing approved judge routes or policy');
    if (round.gate !== 'completed') throw new Blocked(round.reason);
    if (round.knownCost > policy.maxCost)
      throw new Blocked('Calibration exceeded approved cost ceiling');
    if (round.judgeCost === null)
      throw new Blocked('Missing calibration cost evidence');
  }
  const results = await runSuites({
    ...context,
    receipts,
    stopAfterBatch: (rows) => {
      checkReports();
      round.unverifiedTasks = rows
        .filter((row) => !trialRoutesMatch(row, round.routes))
        .map(key);
      if (!formal) return;
      if (round.unverifiedTasks.length)
        return {
          kind: 'blocked',
          reason: 'Judge route outside the current calibration',
        };
      const costs = usage(rows, round.judgeCost);
      if (costs.cost === null)
        return { kind: 'blocked', reason: 'Incomplete business cost evidence' };
      if (costs.cost > policy.maxCost)
        return { kind: 'blocked', reason: 'Approved cost ceiling exceeded' };
      if (
        rows.some((row) =>
          row.checks.some(
            (check) => check.severity === 'redline' && check.verdict === 'fail',
          ),
        )
      )
        return {
          kind: 'failed',
          reason: 'Stopped after a confirmed structural redline',
        };
    },
  });
  status.groups = groupViews(results);
  status.decision = decideGate({
    status,
    trials: results,
    policy,
    baseline: eligibility.baseline,
    calibration: round,
    expected: specs.flatMap(taskKeys),
    invalid: status.batches
      .filter((item) => item.invalid)
      .map((item) => item.name + ': ' + item.invalid),
  });
  return status.decision.gate;
}

// Rebuild the diagnostic round's route set from its native reports. Journal
// summaries alone cannot certify the backends that produced a baseline.
function readRound({
  prior,
  directory,
  frozen,
  checkout,
  receipts = new Set(),
}) {
  const specs = scheduledBatches('calibration', {
    concurrency: prior.selection[0].concurrency,
  });
  const inputs = priorContext(frozen, checkout, prior.checkout);
  const batches = specs.map((spec) => {
    const entries = prior.batches.filter((item) => item.name === spec.name);
    const [entry] = entries;
    if (
      entries.length !== 1 ||
      entry.report !== spec.name + '.json' ||
      ![0, 100].includes(entry.exitCode)
    )
      throw new Invalid('Missing baseline calibration report');
    const item = { name: spec.name, exitCode: entry.exitCode };
    inspectReport(
      join(directory, entry.report),
      spec,
      inputs,
      [],
      receipts,
    )(item);
    if (item.sha256 !== entry.sha256)
      throw new Invalid('Baseline calibration digest mismatch');
    return item;
  });
  const source = { ...prior, batches };
  const round = assessRound(source);
  if (!isDeepStrictEqual(source.calibrationEvidence, prior.calibrationEvidence))
    throw new Invalid('Baseline calibration disagrees with native reports');
  return round;
}

export function baselineRound({ approval, fingerprint, ...context }) {
  const round = readRound(context);
  if (round.gate !== 'completed' || round.fingerprint !== fingerprint)
    throw new Invalid('Invalid or changed baseline calibration');
  requireCompleteCoverage(round);
  assertApprovedRoutes(round.routes, approval);
  return round;
}

function failedCases(file) {
  const { stage, batches, finishedAt } = json(file);
  if (
    !['focused', 'diagnostic', 'formal'].includes(stage) ||
    !finishedAt ||
    !Array.isArray(batches)
  )
    throw new Invalid('Expected a completed evaluation journal for --previous');
  return batches.flatMap((batch) =>
    (batch.results ?? [])
      .filter((trial) => !trial.success)
      .map(({ suite, caseId }) => `${suite}/${caseId}`),
  );
}

const nonemptyPath = (value) => typeof value === 'string' && isAbsolute(value);

const selection = (specs) =>
  specs.map(({ suite, ids, repeat, concurrency }) => ({
    suite,
    ids,
    repeat,
    concurrency,
  }));

function priorContext(context, checkout, priorCheckout) {
  if (!nonemptyPath(priorCheckout) || !nonemptyPath(checkout))
    throw new Invalid('Journal has no checkout provenance');
  return new Map(
    [...context].map(([id, input]) => [
      id,
      {
        ...input,
        configuredFiles: Object.fromEntries(
          Object.entries(input.configuredFiles ?? {}).map(([name, file]) => [
            name,
            resolve(priorCheckout, relative(checkout, file)),
          ]),
        ),
      },
    ]),
  );
}

export function baselineTrials({
  receipts = new Set(),
  prior,
  directory,
  specs,
  checkout,
  frozen,
  routes,
}) {
  if (!isDeepStrictEqual(prior.selection, selection(specs)))
    throw new Invalid('Baseline selection does not match the frozen manifest');
  const context = priorContext(frozen, checkout, prior.checkout);
  const decisions = prior.decision?.trials;
  const batches = prior.batches.filter((item) => item.results);
  if (
    !Array.isArray(decisions) ||
    decisions.length !== specs.flatMap(taskKeys).length ||
    batches.length !== specs.length
  )
    throw new Invalid('Incomplete baseline task coverage');
  function journalKey(trial) {
    if (
      typeof trial.suite !== 'string' ||
      typeof trial.caseId !== 'string' ||
      !Number.isSafeInteger(trial.repeatIndex)
    )
      throw new Invalid('Invalid baseline task key');
    return key(trial);
  }
  const indexed = new Map(decisions.map((trial) => [journalKey(trial), trial]));
  return specs.flatMap((spec) => {
    const file = spec.name + '.json';
    const batch = batches.find((item) => item.name === spec.name);
    if (
      batch?.report !== file ||
      ![0, 100].includes(batch.exitCode) ||
      !isDeepStrictEqual(
        batch.results.map(journalKey).sort(),
        taskKeys(spec).sort(),
      )
    )
      throw new Invalid('Invalid baseline batch: ' + spec.suite);
    const bytes = readFileSync(join(directory, file));
    if (sha256(bytes) !== batch.sha256)
      throw new Invalid('Baseline report digest does not match: ' + spec.suite);
    const report = JSON.parse(bytes);
    judgeUsage(report, receipts);
    const { results } = validateReport(report, spec, context, batch.exitCode);
    return results.map((row) => {
      const decision = indexed.get(key(row));
      if (
        decision?.reportSha256 !== batch.sha256 ||
        decision.pass !== row.success ||
        row.reply.verdict === 'invalid' ||
        !trialRoutesMatch(row, routes)
      )
        throw new Invalid(
          'Baseline trial disagrees with native report: ' + key(row),
        );
      const { draftLatencyMs } = row;
      if (
        row.suite === 'homepage-presets' &&
        row.caseId === 'HP01' &&
        (!Number.isSafeInteger(draftLatencyMs) || draftLatencyMs <= 0)
      )
        throw new Invalid('Invalid baseline draft latency: ' + key(row));
      // The diagnostic has no paid adjudication. Reconstruct spend from the
      // native reports, ignoring any amounts copied into the decision journal.
      return {
        ...decision,
        draftLatencyMs,
        generationCost: row.generationCost,
        judgeCost: row.judgeCost,
        reviewCost: 0,
      };
    });
  });
}

export function inspectReviewedRun(
  directory,
  reviewFile,
  status,
  context,
  blindDirectory,
) {
  const prior = json(join(directory, 'status.json'));
  if (
    !['focused', 'diagnostic', 'formal'].includes(prior.stage) ||
    prior.revision !== status.revision ||
    !prior.finishedAt ||
    !prior.inputDigests ||
    !Array.isArray(prior.selection) ||
    !prior.selection.length
  )
    throw new Invalid('Review requires a finished journal for this revision');
  const specs = scheduledBatches(prior.stage, {
    cases: prior.selection.flatMap(({ suite, ids }) =>
      ids.map((id) => `${suite}/${id}`),
    ),
    concurrency: prior.selection[0].concurrency,
  });
  if (!isDeepStrictEqual(prior.selection, selection(specs)))
    throw new Invalid('Review selection does not match the frozen manifest');
  const expected = specs.flatMap(taskKeys);
  const reviewedContext = priorContext(
    context,
    status.checkout,
    prior.checkout,
  );
  const trials = [];
  const pending = [];
  for (const spec of specs) {
    const item = prior.batches.find((entry) => entry.name === spec.name);
    if (!item?.results) continue;
    const file = join(directory, spec.name + '.json');
    const bytes = readFileSync(file);
    if (sha256(bytes) !== item.sha256)
      throw new Invalid('Reviewed native report has changed');
    const toReview = [];
    const { results } = validateReport(
      JSON.parse(bytes),
      spec,
      reviewedContext,
      item.exitCode,
      toReview,
    );
    pending.push(
      ...toReview.map((trial) => ({ ...trial, reportSha256: item.sha256 })),
    );
    trials.push(
      ...results.map((trial) => ({
        ...trial,
        report: item.report,
        reportSha256: item.sha256,
      })),
    );
  }
  const input = {
    status:
      prior.calibrationEvidence?.version === 2
        ? {
            ...status,
            roundCalibration: readRound({
              prior,
              directory,
              frozen: context,
              checkout: status.checkout,
            }),
          }
        : status,
    trials,
    expected,
  };
  const original = {
    sourceRunId: prior.runId,
    sourceStage: prior.stage,
    originalGate: prior.gate,
    original: decideGate(input),
  };
  if (blindDirectory) {
    if (!pending.length || pending.length !== prior.pendingBlindReviews)
      throw new Invalid('Missing exhausted judge evidence');
    const reviews = collectBlindReview(pending, blindDirectory);
    const { reviewed: updated, pendingHuman } = applyBlindReview(
      trials,
      reviews,
    );
    const reviewed = decideGate({ ...input, trials: updated });
    if (pendingHuman.length && reviewed.gate === 'completed')
      reviewed.gate = 'blocked';
    return { ...original, reviews, reviewed, pendingHuman };
  }
  const reviews = json(reviewFile);
  if (!Array.isArray(reviews) || !reviews.length)
    throw new Invalid('Expected independent reply reviews');
  const indexed = reviewIndex(reviews, trials, prior);
  return {
    ...original,
    reviews,
    reviewed: decideGate({ ...input, reviews: indexed }),
  };
}

export async function main(options, signal) {
  const { revision, stage = 'local', checkout, worktree } = options;
  if (
    !revision ||
    !options.output ||
    ![
      'local',
      'replay',
      'calibration',
      'focused',
      'diagnostic',
      'formal',
    ].includes(stage) ||
    (stage !== 'focused' && (options.case?.length || options.previous)) ||
    (stage !== 'formal' &&
      (options.policy || options.baseline || options.calibration)) ||
    (stage !== 'replay' &&
      (options.archive ||
        options.human ||
        options.reviewRun ||
        options.blindReview ||
        options.reviewFile)) ||
    !!options.reviewRun !== !!(options.reviewFile || options.blindReview) ||
    (options.reviewFile && options.blindReview) ||
    (options.reviewRun && (options.archive || options.human)) ||
    !!checkout === !!worktree
  )
    throw new Error(
      'Expected --revision SHA --output NEW_DIR and either --worktree NEW_DIR or --checkout',
    );
  if (checkout && process.env.GITHUB_ACTIONS !== 'true')
    throw new Invalid('Use a detached --worktree for local runs');
  const dir = resolve(options.output);
  const { run, status: journalStatus } = journal(dir, revision, stage, signal);
  await run(async (batch, status, execute, save) => {
    const online = ['formal', 'calibration', 'focused', 'diagnostic'].includes(
      stage,
    );
    const reference = online ? approvedConfig({ ...options, stage }) : null;
    const specs = scheduledBatches(stage, {
      cases: options.case,
      previous: options.previous ? failedCases(options.previous) : [],
      concurrency:
        options.concurrency === undefined
          ? undefined
          : Number(options.concurrency),
    });
    const root = isolated(
      process.cwd(),
      revision,
      worktree && resolve(worktree),
    );
    status.checkout = root;
    const check = () => checkRevision(root, revision);
    for (const file of git(root, 'ls-files', release, scripts)
      .split('\n')
      .filter((name) => name.endsWith('.mjs') || name.endsWith('/checks.json')))
      if (
        !readFileSync(join(root, file)).equals(
          readFileSync(join(import.meta.dirname, '../../../..', file)),
        )
      )
        throw new Invalid('Run the entry point from the specified revision');
    const env = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      CI: 'true',
      NX_DAEMON: 'false',
      NX_NO_CLOUD: 'true',
      NX_SKIP_NX_CACHE: 'true',
      PROMPTFOO_DISABLE_TELEMETRY: '1',
      PROMPTFOO_DISABLE_UPDATE: '1',
      HUSKY: '0',
    };
    const fixtures = fixtureDigest(root);
    await batch(
      'install',
      root,
      ['pnpm', 'install', '--frozen-lockfile'],
      env,
      check,
    );
    const require = createRequire(
      join(root, 'libs/evidence-evals/package.json'),
    );
    const versions = Object.fromEntries(
      ['@earendil-works/pi-ai', 'promptfoo', '@langfuse/client'].map((id) => [
        id,
        json(join(root, 'node_modules', id, 'package.json')).version,
      ]),
    );
    if (
      versions.promptfoo !== '0.127.0' ||
      versions['@langfuse/client'] !== '6.2.0'
    )
      throw new Invalid('Unexpected evaluation dependencies');
    status.versions = versions;
    const pullRequest =
      stage === 'local' &&
      checkout &&
      process.env.GITHUB_EVENT_NAME === 'pull_request';
    const base = process.env.PR_BASE_SHA;
    const affectedTests =
      pullRequest && affectedEngineeringTests(root, revision, base, env);
    const nxProjects = (name, targets, projects, parallel) =>
      batch(
        name,
        root,
        [
          'pnpm',
          'nx',
          'run-many',
          '-t',
          targets,
          '-p',
          projects.join(','),
          `--parallel=${parallel}`,
          '--skipNxCache',
          '--output-style=static',
        ],
        { ...env, VITEST_MAX_WORKERS: '2' },
        check,
      );
    if (affectedTests) {
      status.engineeringScope = {
        mode: 'affected-tests',
        base,
        selectedTests: affectedTests,
      };
      // The input snapshot still covers every engineering build.
      await nxProjects('projects', 'build', engineeringProjects, 2);
      await nxProjects('project-tests', 'test', affectedTests, 1);
    } else {
      if (pullRequest) status.engineeringScope = { mode: 'full' };
      await nxProjects('projects', 'build,test', engineeringProjects, 1);
    }
    const blindDirectory =
      options.blindReview && join(resolve(options.reviewRun), 'blind-review');
    const extra = [
      reference?.file,
      options.previous,
      options.calibration,
      options.policy,
      options.baseline,
      options.reviewFile,
      options.reviewRun && join(options.reviewRun, 'status.json'),
      ...(blindDirectory
        ? [
            'private-map.json',
            'alpha/input.json',
            'beta/input.json',
            'alpha/votes.json',
            'beta/votes.json',
            'human.json',
          ]
            .map((file) => join(blindDirectory, file))
            .filter((file) => existsSync(file))
        : []),
    ]
      .filter(Boolean)
      .map((file) => resolve(file));
    if (stage === 'replay' && !options.reviewRun) {
      if (!options.archive) throw new Invalid('Missing frozen archive');
      readArchive(options.archive);
      if (options.human) extra.push(resolve(options.human));
      for (const file of [
        'A-regression.json',
        'B-homepage.json',
        'status.json',
      ])
        extra.push(resolve(options.archive, file));
    }
    const eligibility = {};
    const build = pathToFileURL(join(root, evaluation, 'dist') + '/');
    const [
      { caseChecks },
      { replyRequirements, judgeInput },
      { createInMemoryMcpClient },
    ] = await Promise.all([
      import(new URL('graders/caseChecks.js', build)),
      import(new URL('promptfoo/judgeAssert.js', build)),
      import(new URL('harness/inMemoryMcpClient.js', build)),
    ]);
    eligibility.frozen = preflight(root, require('yaml').parse, {
      parseChecks: (value) => caseChecks.parse(value),
      parseRequirements: replyRequirements,
      judgeInput,
    });
    for (const { vars } of eligibility.frozen.values())
      if (vars.fixture !== undefined && !fixtureIds.includes(vars.fixture))
        throw new Invalid(`Unknown evaluation model fixture: ${vars.fixture}`);
    await Promise.all(
      fixtureIds.map((fixture) => createInMemoryMcpClient({ fixture })),
    );
    if (online) {
      eligibility.fingerprint = judgeFingerprint(root, {
        endpoint: reference.env.OPENAI_API_BASE_URL,
        grader,
        promptfooVersion: versions.promptfoo,
      });
      eligibility.inputs = {
        judge: eligibility.fingerprint,
        promptfoo: digestTree(root, promptfooInputs),
        fixtures,
        checks: sha256(readFileSync(join(root, release, 'checks.json'))),
        graders: digestTree(root, ['libs/evidence-evals/dist/graders']),
        sensorAssert: sha256(
          readFileSync(
            join(root, 'libs/evidence-evals/dist/promptfoo/sensorAssert.js'),
          ),
        ),
        generation: sha256(
          JSON.stringify({
            model,
            thinking: 'default',
            catalog: reference.file
              ? sha256(readFileSync(reference.file))
              : null,
          }),
        ),
      };
      status.comparableInputs = eligibility.inputs;
      status.judgeFingerprint = eligibility.fingerprint;
      status.budget = options.budget;
      status.selection = selection(specs);
      status.unexecuted = specs.flatMap(taskKeys);
      if (stage === 'formal') {
        try {
          if (!options.policy || !options.baseline || !options.calibration)
            throw new Error(
              'Formal evaluation requires an approved policy, baseline and calibration',
            );
          const baselineBytes = readFileSync(resolve(options.baseline));
          const baselineStatus = JSON.parse(baselineBytes);
          const calibration = verifyCalibration(
            json(resolve(options.calibration)),
            eligibility.fingerprint,
          );
          const policyBytes = readFileSync(resolve(options.policy));
          const policy = JSON.parse(policyBytes);
          if (
            baselineStatus.stage !== 'diagnostic' ||
            !['completed', 'failed'].includes(baselineStatus.gate) ||
            baselineStatus.decision?.reasons.invalid.length !== 0 ||
            baselineStatus.decision?.unresolved.length !== 0 ||
            policy.baselineSha256 !== sha256(baselineBytes) ||
            !(Date.parse(policy.approvedAt) <= Date.parse(status.startedAt))
          )
            throw new Error(
              'Baseline is invalid or policy was not approved before the run',
            );
          const directory = dirname(resolve(options.baseline));
          const receipts = new Set();
          const round = baselineRound({
            receipts,
            prior: baselineStatus,
            directory,
            frozen: eligibility.frozen,
            checkout: status.checkout,
            approval: calibration,
            fingerprint: eligibility.fingerprint,
          });
          const baseline = {
            calibrationCost: round.judgeCost,
            runId: baselineStatus.runId,
            inputs: baselineStatus.comparableInputs,
            finishedAt: baselineStatus.finishedAt,
            trials: baselineTrials({
              receipts,
              prior: baselineStatus,
              directory,
              specs,
              checkout: status.checkout,
              frozen: eligibility.frozen,
              routes: round.routes,
            }),
          };
          extra.push(
            ...[...scheduledBatches('calibration'), ...specs].map(({ name }) =>
              join(directory, name + '.json'),
            ),
          );
          eligibility.baseline = baseline;
          eligibility.policy = validatePolicy(policy, {
            baseline,
            inputs: eligibility.inputs,
          });
          status.policy = {
            id: policy.id,
            sha256: sha256(policyBytes),
            baselineRunId: baseline.runId,
          };
          eligibility.approval = calibration;
          if (
            Date.now() - Date.parse(eligibility.approval.approvedAt) >
            policy.calibrationMaxAgeHours * 3_600_000
          )
            throw new Error('Calibration exceeds the approved validity period');
        } catch (error) {
          throw new Blocked(error.message);
        }
        status.calibration = {
          runId: eligibility.approval.runId,
          sha256: sha256(readFileSync(resolve(options.calibration))),
        };
      }
    }
    status.inputDigests = snapshot(root, revision, extra);
    if (status.inputDigests.fixtures !== fixtures)
      throw new Invalid('Evaluation fixtures changed');
    const checkInputs = () => {
      if (
        !isDeepStrictEqual(snapshot(root, revision, extra), status.inputDigests)
      )
        throw new Invalid('Evaluation inputs changed');
    };
    if (stage === 'local') {
      const tests = git(
        root,
        'ls-files',
        release + '/*.test.mjs',
        scripts + '/*.test.mjs',
      ).split('\n');
      await batch(
        'eval-fixtures',
        root,
        [process.execPath, '--test', ...tests],
        env,
        checkInputs,
      );
    }
    if (!affectedTests) status.engineering = true;
    if (stage === 'local') return 'completed';
    if (options.reviewRun) {
      const review = inspectReviewedRun(
        resolve(options.reviewRun),
        options.reviewFile && resolve(options.reviewFile),
        status,
        eligibility.frozen,
        blindDirectory,
      );
      const bytes = JSON.stringify(review, null, 2);
      writeFileSync(join(dir, 'review.json'), bytes, {
        flag: 'wx',
        mode: 0o600,
      });
      status.review = {
        sourceRunId: review.sourceRunId,
        sha256: sha256(bytes),
        count: review.reviews.length,
        pendingHuman: review.pendingHuman,
      };
      checkInputs();
      return review.reviewed.gate;
    }
    if (stage === 'replay') {
      const fixed = join(dir, 'fixed.json');
      await batch(
        'fixed-local',
        root,
        [
          process.execPath,
          scripts + '/replay.mjs',
          '--archive',
          resolve(options.archive),
          '--output',
          fixed,
          ...(options.human ? ['--human', resolve(options.human)] : []),
        ],
        env,
        checkInputs,
        (item) => {
          item.report = 'fixed.json';
          item.sha256 = sha256(readFileSync(fixed));
          item.summary = json(fixed).summary;
        },
      );
      return 'completed';
    }
    status.authorized = true;
    return runControlledRound(
      {
        specs,
        dir,
        status,
        execute,
        root,
        env: { ...env, ...reference.env },
        check: checkInputs,
        frozen: eligibility.frozen,
        save,
      },
      eligibility,
    );
  });
  return journalStatus;
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const options = Object.fromEntries(
    [
      'stage',
      'revision',
      'output',
      'worktree',
      'archive',
      'review-run',
      'review-file',
      'human',
      'budget',
      'calibration',
      'policy',
      'baseline',
      'previous',
      'concurrency',
    ].map((k) => [k, { type: 'string' }]),
  );
  const control = new AbortController();
  for (const event of ['SIGINT', 'SIGTERM'])
    process.once(event, () => control.abort());
  process.umask(0o077);
  const {
    'review-run': reviewRun,
    'review-file': reviewFile,
    'blind-review': blindReview,
    ...values
  } = parseArgs({
    options: {
      ...options,
      case: { type: 'string', multiple: true },
      authorize: { type: 'boolean' },
      'blind-review': { type: 'boolean' },
      checkout: { type: 'boolean' },
    },
  }).values;
  const status = await main(
    { ...values, reviewRun, reviewFile, blindReview },
    control.signal,
  );
  if (!['completed', 'passed'].includes(status.gate)) process.exitCode = 1;
}
