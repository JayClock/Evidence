import { execFileSync, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, relative } from 'node:path';

const { ARM, SCENARIO, RUNNER_TEMP, GITHUB_STEP_SUMMARY } = process.env;
const nx = 'node_modules/.bin/nx';
const changes = {
  docs: 'apps/docs/index.md',
  feature: 'libs/desktop/feature-ledger/src/ObjectListView.spec.tsx',
  'cli-test': 'apps/cli/src/router.spec.ts',
  'cli-source': 'apps/cli/src/cli.ts',
  'model-core': 'libs/evidence-model-core/src/index.ts',
};
const tests = {
  full: ['run-many'],
  desktop: ['run', 'desktop:test'],
  acceptance: ['run', 'evidence-acceptance:test'],
  cli: ['run', 'cli:test'],
  cache: ['run-many', '-p', 'evidence-schema', 'desktop-ui-chat'],
};
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const round = (n) => Math.round(n * 100) / 100;

function graph(dir, name, args) {
  const file = join(dir, `${name}.graph.json`);
  execFileSync(nx, [...args, `--graph=${file}`], { stdio: 'inherit' });
  return json(file).tasks;
}

function scope(dir) {
  const rows = [];
  for (const [name, file] of Object.entries(changes)) {
    if (!existsSync(file)) throw new Error(`Missing benchmark input ${file}`);
    for (const target of ['test', 'build', 'generate-schemas']) {
      const args = ['affected', '-t', target, `--files=${file}`];
      const { tasks } = graph(dir, `${name}-${target}`, args);
      const ids = Object.keys(tasks);
      rows.push({
        name,
        file,
        target,
        selected: ids.filter((id) => id.endsWith(`:${target}`)),
        ids,
      });
    }
  }
  return rows;
}

// Nx 23 uses dependency IDs and Nx 24 stores objects with an id field.
function criticalPath(dependencies, durations) {
  const totals = new Map();
  function visit(id) {
    if (!totals.has(id)) {
      const parents = dependencies[id].map((dep) => visit(dep.id ?? dep));
      totals.set(id, (durations.get(id) ?? 0) + Math.max(0, ...parents));
    }
    return totals.get(id);
  }
  return Math.max(0, ...Object.keys(dependencies).map(visit));
}

function measure(dir, pass, args, workers) {
  const profile = join(dir, `${pass}.profile.json`);
  const usage = join(dir, `${pass}.usage`);
  const start = performance.now();
  // GNU time reports CPU seconds across child processes and the largest individual RSS.
  const result = spawnSync(
    '/usr/bin/time',
    ['-o', usage, '-f', '%U %S %M', 'timeout', '60m', nx, ...args],
    {
      stdio: 'inherit',
      // Nx 23 joins this path to cwd, while Nx 24 resolves it against cwd.
      env: {
        ...process.env,
        NX_PROFILE: relative(process.cwd(), profile),
        VITEST_MAX_WORKERS: workers,
      },
    },
  );
  const elapsed = (performance.now() - start) / 1000;
  if (result.error) throw result.error;
  const [user, system, rss] = readFileSync(usage, 'utf8')
    .trim()
    .split('\n')
    .at(-1)
    .split(' ')
    .map(Number);
  const events = existsSync(profile)
    ? json(profile).filter((event) => event.ph === 'X')
    : [];
  const durations = new Map(
    events.map((event) => [event.name, event.dur / 1e6]),
  );
  const { tasks, dependencies } = graph(dir, pass, args);
  const planned = Object.keys(tasks).length;
  const missing = planned > 0 && events.length === 0;
  const failed = events
    .filter((event) => event.args.status === 'failure')
    .map((event) => event.name);
  const hits = events.filter((event) =>
    event.args.status.includes('cache'),
  ).length;
  const status =
    result.status === 124
      ? 'timeout'
      : result.status !== 0 || failed.length
        ? 'failed'
        : missing
          ? 'missing profile'
          : 'passed';
  const row = {
    pass,
    status,
    exitCode: result.status,
    seconds: round(elapsed),
    planned,
    completed: events.length,
    hits,
    failed,
    cpuPercent: round(((user + system) / elapsed) * 100),
    maxRssMiB: round(rss / 1024),
    criticalSeconds: round(criticalPath(dependencies, durations)),
    tasks: events
      .map((event) => ({
        task: event.name,
        seconds: round(event.dur / 1e6),
        status: event.args.status,
      }))
      .sort((a, b) => b.seconds - a.seconds),
  };
  if (status !== 'passed') process.exitCode = 1;
  return row;
}

function run() {
  const [, parallel, workers] = /^(?:before|after)-(\d+)x(\d+)$/.exec(ARM);
  const dir = join(RUNNER_TEMP, 'benchmark');
  mkdirSync(dir, { recursive: true });
  const data = {
    arm: ARM,
    scenario: SCENARIO,
    revision: execFileSync('git', ['rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim(),
    nx: json('node_modules/nx/package.json').version,
    cpus: availableParallelism(),
    rows: [],
  };
  if (SCENARIO === 'scope') {
    data.scope = scope(dir);
  } else {
    const args = tests[SCENARIO]
      ? [...tests[SCENARIO]]
      : ['affected', `--files=${changes[SCENARIO]}`];
    if (!tests[SCENARIO] && !changes[SCENARIO])
      throw new Error('Unknown scenario');
    if (args[0] !== 'run') args.push('-t', 'test');
    args.push(`--parallel=${parallel}`, '--outputStyle=static');
    if (SCENARIO !== 'cache') args.push('--skipNxCache');
    data.rows.push(measure(dir, 'cold', args, workers));
    if (SCENARIO === 'cache' && !process.exitCode)
      data.rows.push(measure(dir, 'warm', args, workers));
  }
  writeFileSync(join(dir, 'result.json'), JSON.stringify(data, null, 2));
}

function report() {
  const results = readdirSync('results')
    .sort()
    .map((name) => join('results', name, 'result.json'))
    .filter(existsSync)
    .map(json);
  const lines = [`## Nx benchmark · ${SCENARIO}`, ''];
  for (const { arm, revision, nx: version, cpus } of results) {
    lines.push(
      `- ${arm} · ${revision.slice(0, 10)} · Nx ${version} · ${cpus} CPUs`,
    );
  }
  if (SCENARIO === 'scope') {
    lines.push(
      '',
      '| Change | Target | Before | After |',
      '|---|---|---:|---:|',
    );
    const count = (arm, name, target) => {
      const entry = results
        .find((result) => result.arm === arm)
        ?.scope.find((item) => item.name === name && item.target === target);
      return entry
        ? `${entry.selected.length} / ${entry.ids.length}`
        : 'missing';
    };
    for (const name of Object.keys(changes)) {
      for (const target of ['test', 'build', 'generate-schemas']) {
        lines.push(
          `| ${name} | ${target} | ${count('before-1x2', name, target)} | ${count('after-1x2', name, target)} |`,
        );
      }
    }
    lines.push(
      '',
      'Counts show matching target tasks / all scheduled tasks including dependencies.',
    );
  } else {
    lines.push(
      '',
      '| Nx × Vitest | Pass | Status | Wall s | Tasks / planned | Hits | CPU % | Max RSS MiB | Critical s | Failed tasks |',
      '|---|---|---|---:|---:|---:|---:|---:|---:|---:|',
    );
    for (const { arm, rows } of results) {
      for (const row of rows) {
        lines.push(
          `| ${arm} | ${row.pass} | ${row.status} | ${row.seconds} | ${row.completed}/${row.planned} | ${row.hits} | ${row.cpuPercent} | ${row.maxRssMiB} | ${row.criticalSeconds} | ${row.failed.length} |`,
        );
      }
    }
    lines.push(
      '',
      'Wall time covers the Nx invocation only. CPU uses 100% per core. RSS is the maximum for a single process. Critical time is the longest dependency chain in the task profile.',
    );
    for (const { arm, rows } of results) {
      for (const row of rows) {
        lines.push(
          '',
          `### ${arm} · ${row.pass}`,
          '',
          '| Task | Seconds | Result |',
          '|---|---:|---|',
        );
        for (const task of row.tasks)
          lines.push(`| ${task.task} | ${task.seconds} | ${task.status} |`);
      }
    }
  }
  if (process.env.MATRIX_RESULT !== 'success' || results.length === 0) {
    lines.push(
      '',
      '**Incomplete benchmark. See the failed matrix jobs before comparing results.**',
    );
    process.exitCode = 1;
  }
  appendFileSync(GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
}

if (process.argv[2] === 'measure') run();
else if (process.argv[2] === 'report') report();
else throw new Error('Expected measure or report');
