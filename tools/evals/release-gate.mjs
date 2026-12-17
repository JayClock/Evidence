import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import {
  openSync,
  closeSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { basename, join, relative, resolve, sep } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import {
  batches,
  command,
  grader,
  judgeModel,
  model,
  preflight,
  validateReport,
} from './batches.mjs';
import {
  sha256,
  readArchive,
  key,
} from '../../libs/evidence-evals/scripts/p5/trials.mjs';

const projects =
  'evidence-schema,evidence-cel,evidence-model-core,evidence-model-session,evidence-fulfillment,evidence-api,evidence-acceptance-compiler,evidence-sensors,evidence-mcp,evidence-agent,evidence-evals,evidence-delivery-pipeline,cli';
const examples =
  'column-subscription commodity-rfp freight-dispatch home-renovation insurance-claim lab-testing-commission multi-channel-retail network performance-agreement saas-usage-billing sprint-delivery venue-booking-cancellation video-vip-membership workflows/order-evolution/v1 workflows/order-evolution/v2'.split(
    ' ',
  );
const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  }).trim();
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const scripts = 'libs/evidence-evals/scripts/p5';
const now = () => new Date().toISOString();
class Invalid extends Error {}
export function checkRevision(root, rev) {
  if (
    git(root, 'rev-parse', 'HEAD') !== rev ||
    git(root, 'status', '--porcelain', '--untracked-files=no')
  )
    throw new Invalid('Verification checkout changed');
}
function digestTree(root, dirs) {
  const hash = createHash('sha256');
  for (const dir of dirs) {
    const base = join(root, dir);
    for (const file of readdirSync(base, {
      recursive: true,
      withFileTypes: true,
    })
      .filter((e) => e.isFile())
      .map((e) => relative(root, join(e.parentPath, e.name)))
      .sort()) {
      hash.update(
        JSON.stringify([file, sha256(readFileSync(join(root, file)))]),
      );
    }
  }
  return hash.digest('hex');
}
export function snapshot(root, revision, extra = []) {
  checkRevision(root, revision);
  const builds = projects
    .split(',')
    .map((name) =>
      name === 'cli' ? 'apps/cli/dist' : 'libs/' + name + '/dist',
    );
  return {
    lock: sha256(readFileSync(join(root, 'pnpm-lock.yaml'))),
    promptfoo: digestTree(root, ['libs/evidence-evals/promptfoo']),
    examples: digestTree(root, ['examples']),
    build: digestTree(root, builds),
    external: extra.map((path) => sha256(readFileSync(path))),
  };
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
  async function batch(name, cwd, args, env, check, inspect) {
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
      const stop = () => {
        if (child.pid)
          try {
            process.kill(-child.pid, 'SIGTERM');
          } catch (error) {
            if (error.code !== 'ESRCH') throw error;
          }
      };
      signal.addEventListener('abort', stop, { once: true });
      try {
        [item.exitCode, item.signal] = await once(child, 'close');
      } finally {
        signal.removeEventListener('abort', stop);
      }
    } finally {
      closeSync(fd);
      item.finishedAt = now();
      save();
    }
    try {
      if (inspect) inspect(item);
    } catch (error) {
      item.invalid = error.message;
    }
    save();
    signal.throwIfAborted();
    if (item.signal) throw new Error('Interrupted ' + name);
    check();
    if (item.invalid) throw new Invalid(name + ': ' + item.invalid);
    if (item.exitCode !== 0 || item.counts?.failed || item.counts?.errors)
      throw new Error('Failed batch: ' + name);
  }
  async function run(fn) {
    try {
      await fn(batch, status);
      signal.throwIfAborted();
      status.gate = 'passed';
    } catch (error) {
      status.gate =
        signal.aborted || status.batches.at(-1)?.signal
          ? 'interrupted'
          : error instanceof Invalid
            ? 'invalid'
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
export function judgeUsage(report) {
  const routes = new Map();
  for (const row of report.results.results) {
    const grade = row.gradingResult?.componentResults?.find((component) =>
      ['llm-rubric', 'not-llm-rubric'].includes(component.assertion?.type),
    );
    if (!grade) continue;
    const { metadata, tokensUsed } = grade;
    const headers = metadata?.http?.headers;
    const provider = headers?.['x-magpie-provider'] ?? null;
    const model = headers?.['x-magpie-model'] ?? metadata?.model ?? null;
    const id = JSON.stringify([provider, model]);
    const usage = routes.get(id) ?? {
      provider,
      model,
      judgments: 0,
      tokens: 0,
    };
    usage.judgments++;
    if (usage.tokens !== null && Number.isFinite(tokensUsed?.total))
      usage.tokens += tokensUsed.total;
    else usage.tokens = null;
    routes.set(id, usage);
  }
  const totals = report.results.stats?.tokenUsage?.assertions;
  return {
    requests: totals?.numRequests ?? null,
    tokens: totals?.total ?? null,
    routes: [...routes.values()],
  };
}
export function inspectReport(file, batch) {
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
    item.judgeUsage = judgeUsage(report);
    item.counts = validateReport(report, batch);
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
    !options.archive ||
    !options.human ||
    !apiKey ||
    !url ||
    (options.stage !== 'calibration' && !dir)
  )
    throw new Invalid(
      'Judge access requires approval, budget, archive, reviews and pinned configuration',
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
  const judge = provider?.models?.find((m) => m.id === judgeModel);
  const agent = provider?.models?.find((m) => m.id === model);
  if (
    provider?.baseUrl !== url ||
    !judge ||
    (judge.api ?? provider.api) !== 'openai-responses' ||
    (options.stage !== 'calibration' &&
      (!agent || (agent.api ?? provider.api) !== 'openai-completions'))
  )
    throw new Invalid('Reference model unavailable or endpoint mismatch');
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
export function verifyReviews(results) {
  if (results.length !== 21 || new Set(results.map(key)).size !== 21)
    throw new Error('Incomplete fixed results');
  const unexplained = [];
  for (const r of results) {
    const review = r.review ?? r.human;
    if (
      r.status !== 'scored' ||
      !review ||
      (review.source
        ? !['ai-consensus', 'human-adjudicated'].includes(review.source) ||
          typeof review.pass !== 'boolean'
        : !review.reviewer?.trim() || !review.reason?.trim()) ||
      !r.judge ||
      !r.js
    )
      throw new Error('Missing review: ' + key(r));
    for (const field of ['js', 'judge'])
      if (
        r.original[field].pass !== r[field].pass &&
        (!review[field]?.explanation?.trim() ||
          review[field].pass !== r[field].pass)
      )
        unexplained.push(key(r) + ' ' + field);
  }
  if (unexplained.length)
    throw new Error('Unexplained flip: ' + unexplained.join(', '));
}
export function scheduledBatches(stage) {
  if (stage === 'calibration') return batches.filter((batch) => batch.echo);
  return stage === 'formal' ? batches : [];
}

export async function main(options, signal) {
  const { revision, stage = 'local', checkout, worktree } = options;
  if (
    !revision ||
    !options.output ||
    !['local', 'replay', 'calibration', 'formal'].includes(stage) ||
    !!checkout === !!worktree
  )
    throw new Error(
      'Expected --revision SHA --output NEW_DIR and either --worktree NEW_DIR or --checkout',
    );
  if (checkout && process.env.GITHUB_ACTIONS !== 'true')
    throw new Invalid('Use a detached --worktree for local runs');
  const dir = resolve(options.output);
  const { run } = journal(dir, revision, stage, signal);
  await run(async (batch, status) => {
    const root = isolated(
      process.cwd(),
      revision,
      worktree && resolve(worktree),
    );
    const check = () => checkRevision(root, revision);
    for (const file of [
      'tools/evals/release-gate.mjs',
      'tools/evals/batches.mjs',
      scripts + '/trials.mjs',
    ])
      if (
        !readFileSync(join(root, file)).equals(
          readFileSync(join(import.meta.dirname, '../..', file)),
        )
      )
        throw new Invalid('Run the entry point from the specified revision');
    const roots = [
      ...new Set(
        git(root, 'ls-files', 'examples/**/.evidence/model/*')
          .split(String.fromCharCode(10))
          .map((file) => file.split('/.evidence/model/')[0].slice(9)),
      ),
    ].sort();
    if (!isDeepStrictEqual(roots, examples))
      throw new Invalid('Example list changed');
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
    const reference =
      stage === 'formal' || stage === 'calibration'
        ? approvedConfig(options)
        : null;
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
    await batch(
      'projects',
      root,
      [
        'pnpm',
        'nx',
        'run-many',
        '-t',
        'build,test',
        '-p',
        projects,
        '--skipNxCache',
        '--output-style=static',
      ],
      env,
      check,
    );
    const extra = reference?.file ? [reference.file] : [];
    if (stage !== 'local' && options.human) extra.push(resolve(options.human));
    if (stage !== 'local') {
      if (!options.archive) throw new Invalid('Missing frozen archive');
      readArchive(options.archive);
      for (const file of [
        'A-regression.json',
        'B-homepage.json',
        'status.json',
      ])
        extra.push(resolve(options.archive, file));
    }
    status.inputDigests = snapshot(root, revision, extra);
    const checkInputs = () => {
      if (
        !isDeepStrictEqual(snapshot(root, revision, extra), status.inputDigests)
      )
        throw new Invalid('Evaluation inputs changed');
    };
    for (const example of roots)
      await batch(
        'example-' + example.replaceAll('/', '-'),
        root,
        [
          process.execPath,
          'tools/verify-fulfillment-examples.mjs',
          '--example',
          example,
        ],
        env,
        checkInputs,
      );
    if (stage === 'local') return;
    if (reference) {
      preflight(root, require('yaml').parse);
      status.budget = options.budget;
    }
    const fixed = join(dir, 'fixed.json');
    const executionEnv = { ...env, ...reference?.env };
    await batch(
      reference ? 'fixed' : 'fixed-local',
      root,
      [
        process.execPath,
        scripts + '/replay.mjs',
        '--archive',
        resolve(options.archive),
        '--output',
        fixed,
        ...(options.human ? ['--human', resolve(options.human)] : []),
        ...(reference ? ['--judge', join(dir, 'echo'), '--authorize'] : []),
      ],
      executionEnv,
      checkInputs,
      (item) => {
        item.report = 'fixed.json';
        item.sha256 = sha256(readFileSync(fixed));
        const { results, summary } = json(fixed);
        item.summary = summary;
        if (reference) {
          const echo = readFileSync(join(dir, 'echo/echo.json'));
          item.echoSha256 = sha256(echo);
          item.judgeUsage = judgeUsage(JSON.parse(echo));
          verifyReviews(results);
        }
      },
    );
    for (const spec of scheduledBatches(stage)) {
      const file = join(dir, spec.name + '.json');
      await batch(
        spec.name,
        root,
        command(spec, file),
        executionEnv,
        checkInputs,
        inspectReport(file, spec),
      );
    }
  });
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
      'human',
      'budget',
    ].map((k) => [k, { type: 'string' }]),
  );
  const control = new AbortController();
  for (const event of ['SIGINT', 'SIGTERM'])
    process.once(event, () => control.abort());
  await main(
    parseArgs({
      options: {
        ...options,
        authorize: { type: 'boolean' },
        checkout: { type: 'boolean' },
      },
    }).values,
    control.signal,
  );
}
