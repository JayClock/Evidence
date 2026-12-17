import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  checkRevision,
  inspectReport,
  isolated,
  journal,
  judgeUsage,
  verifyReviews,
  approvedConfig,
  scheduledBatches,
} from './release-gate.mjs';
import { batches, command, grader, model } from './batches.mjs';
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'p5-gate-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const dev = join(dir, 'dev');
  mkdirSync(dev);
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.email=local@example.invalid',
        '-c',
        'user.name=fixture',
        ...args,
      ],
      { cwd: dev, encoding: 'utf8' },
    ).trim();
  git('init', '-q');
  writeFileSync(join(dev, 'input'), 'original');
  git('add', 'input');
  git('commit', '-qm', 'baseline');
  const revision = git('rev-parse', 'HEAD');
  const root = isolated(dev, revision, join(dir, 'candidate'));
  const control = new AbortController();
  const output = join(dir, 'output');
  const gate = journal(output, revision, 'formal', control.signal);
  return { git, root, revision, output, control, ...gate };
}
const spec = { ...batches[0], ids: ['G01', 'G02'] };
function fixture(fail = false) {
  const rows = spec.ids.map((id, i) => {
    const success = !fail || i === 1;
    return {
      testCase: {
        description: id + ' fixture',
        metadata: { expectedJudgeVerdict: i === 0 ? 'pass' : 'fail' },
        options: { provider: { id: grader } },
      },
      provider: { id: 'evidence-echo:magpie:' + model + ':default:omit-none' },
      response: { output: 'answer' },
      vars: { answer: 'answer' },
      success,
      failureReason: success ? 0 : 1,
      gradingResult: {
        componentResults: [
          {
            assertion: { type: 'javascript', metric: 'Business response' },
            pass: success,
            reason: 'test',
          },
        ],
      },
    };
  });
  return {
    results: {
      results: rows,
      stats: { errors: 0, successes: fail ? 1 : 2, failures: fail ? 1 : 0 },
    },
  };
}
for (const [scenario, expected] of Object.entries({
  advance: 'passed',
  drift: 'invalid',
  missing: 'invalid',
  duplicate: 'invalid',
  exit: 'failed',
  calibration: 'failed',
  interrupt: 'interrupted',
}))
  test('pinned gate ' + scenario, async (t) => {
    const { root, output, control, revision, git, run } = setup(t);
    const file = join(output, 'batch.json');
    const data = fixture(scenario === 'calibration');
    if (scenario === 'duplicate')
      data.results.results[1] = data.results.results[0];
    if (scenario !== 'missing') writeFileSync(file, JSON.stringify(data));
    const action =
      {
        advance: '',
        drift: 'require("node:fs").writeFileSync("input","drift")',
        exit: 'process.exit(13)',
        interrupt: 'setTimeout(()=>process.exit(1),5000)',
      }[scenario] ?? '';
    const check = () => checkRevision(root, revision);
    let continued = false;
    const task = run(async (batch) => {
      if (scenario === 'advance')
        git('commit', '--allow-empty', '-qm', 'advance');
      if (scenario === 'interrupt') setTimeout(() => control.abort(), 30);
      await batch(
        'calibration',
        root,
        [process.execPath, '-e', action],
        {},
        check,
        inspectReport(file, spec),
      );
      continued = true;
    });
    if (expected === 'passed') await task;
    else await assert.rejects(task);
    const status = JSON.parse(readFileSync(join(output, 'status.json')));
    assert.equal(status.gate, expected);
    assert.equal(continued, expected === 'passed');
    assert.ok(status.finishedAt);
    const item = status.batches[0];
    assert.equal(
      item.exitCode,
      scenario === 'interrupt' ? null : scenario === 'exit' ? 13 : 0,
    );
    if (scenario === 'missing') assert.equal(item.counts, null);
    else assert.equal(item.counts.passed, scenario === 'calibration' ? 1 : 2);
    assert.throws(
      () => journal(output, revision, 'formal', control.signal),
      /EEXIST/,
    );
  });
test('attributes positive and negative judgments to their actual routes', () => {
  const report = fixture(true);
  const { results, stats } = report.results;
  stats.tokenUsage = { assertions: { numRequests: 3, total: 80 } };
  for (const [i, row] of results.entries()) {
    const grade = row.gradingResult.componentResults[0];
    const provider = i === 0 ? 'krill' : 'codex';
    grade.metadata = {
      judgeRoute: {
        provider,
        model: provider + '/gpt-6.2-sol',
        version: 'fixture-v1',
      },
    };
    grade.tokensUsed = { total: i === 0 ? 30 : 20 };
    row.gradingResult.componentResults.unshift({
      assertion: { type: 'javascript' },
    });
  }
  results.push(results[0]);
  const usage = judgeUsage(report);
  assert.equal(usage.requests, 3);
  assert.equal(usage.tokens, 80);
  assert.deepEqual(usage.routes, [
    {
      provider: 'krill',
      model: 'krill/gpt-6.2-sol',
      version: 'fixture-v1',
      judgments: 2,
      tokens: 60,
    },
    {
      provider: 'codex',
      model: 'codex/gpt-6.2-sol',
      version: 'fixture-v1',
      judgments: 1,
      tokens: 20,
    },
  ]);
  const missing = judgeUsage(fixture());
  assert.equal(missing.tokens, null);
  assert.equal(missing.requests, null);
  assert.deepEqual(missing.routes, [
    { provider: null, model: null, version: null, judgments: 2, tokens: null },
  ]);
});
test('native scheduling and full group sizes', () => {
  assert.deepEqual(scheduledBatches('formal'), batches);
  assert.deepEqual(scheduledBatches('replay'), []);
  assert.deepEqual(
    scheduledBatches('calibration').map((b) => b.name),
    ['development', 'holdout'],
  );
  assert.deepEqual(
    batches.map((b) => b.ids.length * b.repeat),
    [22, 8, 12, 9, 18, 102, 7],
  );
  const targetedConcurrency = new Map([
    ['A-regression', '12'],
    ['B-homepage', '9'],
  ]);
  for (const b of batches) {
    const args = command(b, 'out');
    const option = args.indexOf('--max-concurrency');
    assert.equal(
      option === -1 ? undefined : args[option + 1],
      targetedConcurrency.get(b.name),
    );
    assert.ok(!args.includes('--repeat'));
    assert.ok(args.includes('--no-share') && args.includes('--no-cache'));
  }
});
test('calibration requires its own authorization and exposes only judge credentials', () => {
  const options = {
    stage: 'calibration',
    archive: 'frozen',
    human: 'reviews',
    budget: 'approved',
    authorize: true,
  };
  const environment = {
    OPENAI_API_KEY: 'fixture',
    OPENAI_API_BASE_URL: 'https://judge.example/v1',
  };
  for (const missing of ['authorize', 'budget', 'archive', 'human'])
    assert.throws(
      () => approvedConfig({ ...options, [missing]: undefined }, environment),
      /requires approval/,
    );
  const { env } = approvedConfig(options, environment);
  assert.equal(env.EVIDENCE_EVAL_GRADER, grader);
  assert.equal(env.EVIDENCE_PI_AGENT_DIR, undefined);
  assert.equal(env.EVIDENCE_EVAL_API_KEY, undefined);
  assert.throws(
    () => approvedConfig({ ...options, stage: 'formal' }, environment),
    /requires approval/,
  );
});
test('local calibration and formal runs pin the same Magpie Responses model', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'judge-catalog-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const options = {
    stage: 'calibration',
    authorize: true,
    budget: '51 judgments',
    archive: 'archive',
    human: 'reviews',
  };
  const environment = {
    OPENAI_API_BASE_URL: 'http://127.0.0.1:3425/v1',
    OPENAI_API_KEY: 'fixture',
    EVIDENCE_PI_AGENT_DIR: dir,
  };
  const magpie = {
    baseUrl: environment.OPENAI_API_BASE_URL,
    models: [{ id: 'auto/gpt-6.2-sol', api: 'openai-responses' }],
  };
  const save = () =>
    writeFileSync(
      join(dir, 'models.json'),
      JSON.stringify({ providers: { magpie } }),
    );
  save();
  const { env } = approvedConfig(options, environment);
  assert.equal(env.EVIDENCE_EVAL_GRADER, 'openai:responses:auto/gpt-6.2-sol');
  const formal = { ...options, stage: 'formal' };
  const generation = approvedConfig(formal, environment).env;
  assert.equal(generation.EVIDENCE_EVAL_MODEL, 'auto/gpt-6.2-sol');
  assert.equal(generation.EVIDENCE_EVAL_GRADER, env.EVIDENCE_EVAL_GRADER);
  assert.equal(generation.EVIDENCE_PI_AGENT_DIR, dir);
  assert.throws(
    () =>
      approvedConfig(options, {
        ...environment,
        OPENAI_API_BASE_URL: 'http://127.0.0.1:3434/v1',
      }),
    /mismatch/,
  );
  assert.throws(
    () =>
      approvedConfig(options, {
        ...environment,
        OPENAI_API_BASE_URL: 'http://example.org/v1',
      }),
    /Invalid reference/,
  );
  magpie.models[0].api = 'openai-completions';
  save();
  assert.throws(() => approvedConfig(options, environment), /mismatch/);
  assert.throws(() => approvedConfig(formal, environment), /mismatch/);
  magpie.models = [];
  save();
  assert.throws(() => approvedConfig(formal, environment), /mismatch/);
});

test('formal approval is required before any model call', () => {
  assert.throws(
    () => approvedConfig({ authorize: false }),
    /requires approval/,
  );
  assert.throws(() => verifyReviews([]), /Incomplete/);
  const rows = Array.from({ length: 21 }, (_, repeatIndex) => ({
    suite: 'a',
    caseId: 'b',
    repeatIndex,
    status: 'scored',
    human: { reviewer: 'fixture', reason: 'checked' },
    js: { pass: true },
    judge: { pass: true },
    original: { js: { pass: true }, judge: { pass: true } },
  }));
  rows[0].original.js.pass = false;
  rows[1].original.judge.pass = false;
  assert.throws(
    () => verifyReviews(rows),
    /Unexplained flip: a\/b\/0 js, a\/b\/1 judge/,
  );
  rows[0].human.js = { pass: true, explanation: 'checked boundary' };
  assert.throws(() => verifyReviews(rows), /Unexplained flip: a\/b\/1 judge/);
  rows[1].human.judge = { pass: true, explanation: 'checked evidence' };
  verifyReviews(rows);
});
