import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import {
  affectedEngineeringTests,
  approvedConfig,
  baselineTrials,
  baselineRound,
  runControlledRound,
  checkRevision,
  fixtureDigest,
  isolated,
  inspectReviewedRun,
  journal,
  judgeUsage,
  runSuites,
} from './release-gate.mjs';
import {
  command,
  fullBatches,
  grader,
  groupViews,
  model,
  scheduledBatches,
  taskKeys,
  validateReport,
} from './batches.mjs';
import { key, sha256 } from '../p5/trials.mjs';

function setup(t, stage = 'diagnostic') {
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
  const gate = journal(output, revision, stage, control.signal);
  return { git, root, revision, output, control, ...gate };
}

const route = { provider: 'fixture', model: 'judge-v1', version: '2025.1' };
function fixture(spec, failing) {
  const document = {
    manifest: {},
    stories: [],
    entities: [],
    relationships: [],
    rules: [],
    journeys: [],
    readStories: [],
  };
  const vars = {
    request: 'request',
    criterion: 'reply',
    checks: { noWriteToolsCalled: true },
  };
  const finding = {
    checkId: 'readOnly',
    severity: 'redline',
    evidenceRef: '#/response/metadata/toolCalls',
    verdict: 'pass',
    reason: 'verified',
  };
  const frozen = new Map(
    spec.ids.map((id) => [
      `${spec.suite}/${id}`,
      { vars, checks: new Map([['readOnly', finding]]), replyIds: ['reply.1'] },
    ]),
  );
  const rows = taskKeys(spec)
    .map((id) => {
      const [, caseId, repeatIndex] = id.split('/');
      const success = id !== failing;
      const verdict = success ? 'pass' : 'fail';
      return {
        id,
        repeatIndex: Number(repeatIndex),
        vars,
        latencyMs: 125,
        score: Number(success),
        testCase: {
          description: caseId + ' fixture',
          options: { provider: { id: grader } },
        },
        provider: { id: 'evidence-pi:magpie:' + model + ':default:omit-none' },
        response: {
          output: 'answer',
          cost: 0.1,
          tokenUsage: { total: 100, cached: 20 },
          metadata: {
            sensorOutcome: { report: { issues: [] } },
            toolCalls: [],
            writeTools: [],
            beforeDocument: document,
            finalDocument: document,
            turnSnapshots: [{ turn: 1, document }],
            turnEnds: [0],
            turnOutputs: ['answer'],
            draftMetrics: { llmTurns: 1, firstInputTokens: 80, latencyMs: 100 },
          },
        },
        success,
        failureReason: success ? 0 : 1,
        gradingResult: {
          componentResults: [
            {
              assertion: { type: 'javascript', metric: 'Model and trajectory' },
              pass: true,
              reason: 'fixture',
              metadata: { evidenceChecks: [finding] },
            },
            {
              assertion: { type: 'javascript', metric: 'Business response' },
              pass: success,
              reason: 'fixture',
              tokensUsed: { total: 10 },
              metadata: {
                requestedModel: grader,
                judgeRoute: route,
                judgeCost: 0.01,
                replyJudgment: {
                  verdict,
                  checks: [
                    {
                      checkId: 'reply.1',
                      verdict,
                      excerpt: 'answer',
                      ...(verdict === 'fail' && {
                        failureKind: 'contradiction',
                      }),
                      missing: null,
                      reason: 'fixture',
                    },
                  ],
                },
              },
            },
          ],
        },
      };
    })
    .reverse();
  const successes = rows.filter(({ success }) => success).length;
  const report = {
    config: { tags: { suite: spec.suite } },
    runtimeOptions: {
      cache: false,
      repeat: spec.repeat,
      maxConcurrency: spec.concurrency,
    },
    results: {
      results: rows,
      stats: { errors: 0, successes, failures: rows.length - successes },
    },
  };
  return { frozen, report };
}

function baselineFixture(t, changeReport) {
  const directory = mkdtempSync(join(tmpdir(), 'p5-baseline-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const checkout = join(directory, 'candidate');
  const specs = scheduledBatches('formal', { concurrency: 4 });
  const frozen = new Map();
  const prior = {
    checkout: join(directory, 'original'),
    selection: specs.map(({ suite, ids, repeat, concurrency }) => ({
      suite,
      ids: [...ids],
      repeat,
      concurrency,
    })),
    batches: [],
    decision: { trials: [] },
  };
  for (const spec of specs) {
    const { report, frozen: inputs } = fixture(spec, 'homepage-presets/HP01/1');
    for (const [id, input] of inputs) {
      input.configuredFiles = {
        request: join(checkout, 'prompts/request.txt'),
      };
      frozen.set(id, input);
    }
    const results = report.results.results.map((row) => {
      const [suite, caseId] = row.id.split('/');
      row.vars = {
        ...row.vars,
        request: 'file://' + join(prior.checkout, 'prompts/request.txt'),
      };
      row.response.metadata.draftMetrics.latencyMs = 105 + row.repeatIndex;
      return {
        suite,
        caseId,
        repeatIndex: row.repeatIndex,
        pass: row.success,
        draftLatencyMs: 999,
      };
    });
    if (spec.suite === 'homepage-presets')
      changeReport?.(
        report,
        report.results.results.find(
          (row) => row.id === 'homepage-presets/HP01/1',
        ),
      );
    const file = spec.name + '.json';
    const bytes = JSON.stringify(report);
    writeFileSync(join(directory, file), bytes);
    const digest = sha256(bytes);
    prior.batches.push({
      name: spec.name,
      report: file,
      results,
      sha256: digest,
      exitCode: report.results.stats.failures ? 100 : 0,
    });
    prior.decision.trials.push(
      ...results.map((trial) => ({ ...trial, reportSha256: digest })).reverse(),
    );
  }
  return { prior, directory, specs, checkout, frozen, routes: [route] };
}

test('baseline draft latency comes from all three native HP01 rows across checkouts, including failures', (t) => {
  const input = baselineFixture(t);
  Object.assign(input.prior.decision.trials[0], {
    generationCost: 100,
    judgeCost: 10,
    reviewCost: 10,
  });
  const results = baselineTrials(input);
  assert.equal(results.length, 127);
  assert.equal(results[0].generationCost, 0.1);
  assert.equal(results[0].judgeCost, 0.01);
  assert.equal(results[0].reviewCost, 0);
  assert.deepEqual(
    results
      .filter((row) => row.caseId === 'HP01')
      .sort((a, b) => a.repeatIndex - b.repeatIndex)
      .map(({ pass, draftLatencyMs }) => [pass, draftLatencyMs]),
    [
      [true, 105],
      [false, 106],
      [true, 107],
    ],
  );
  writeFileSync(join(input.directory, 'regression.json'), '{}');
  assert.throws(() => baselineTrials(input), /digest/);
});

test('baseline requires matching selection and task identities in the journal and reports', (t) => {
  const input = baselineFixture(t);
  for (const mutation of [
    (s) => s.selection[1].concurrency++,
    (s) => s.selection[2].repeat++,
    (s) => s.selection[0].ids.pop(),
    (s) => s.decision.trials.pop(),
    (s) => (s.decision.trials[1] = s.decision.trials[0]),
    (s) => (s.decision.trials[0].repeatIndex = '0'),
    (s) => (s.decision.trials[0].reportSha256 = '0'.repeat(64)),
    (s) => (s.decision.trials[0].pass = false),
    (s) => s.batches[1].results.pop(),
  ]) {
    const prior = structuredClone(input.prior);
    mutation(prior);
    assert.throws(() => baselineTrials({ ...input, prior }), /baseline/i);
  }
});

test('even a matching digest cannot substitute for validated baseline inputs, judge, runtime and timing', (t) => {
  for (const value of [
    undefined,
    null,
    -1,
    0,
    1.5,
    '100',
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    const input = baselineFixture(t, (_, row) => {
      row.response.metadata.draftMetrics.latencyMs = value;
    });
    assert.throws(
      () => baselineTrials(input),
      /draft latency: homepage-presets\/HP01\/1/,
    );
  }
  for (const change of [
    (report) => report.runtimeOptions.maxConcurrency++,
    (_, row) => (row.vars.request = 'file:///elsewhere'),
    (_, row) =>
      (row.gradingResult.componentResults[1].metadata.judgeRoute = {
        ...route,
        version: 'other',
      }),
  ])
    assert.throws(
      () => baselineTrials(baselineFixture(t, change)),
      /configuration|Unexpected input|disagrees/,
    );
});

test('unified online manifest has 127 unique tasks and A/B are report views', () => {
  const specs = scheduledBatches('formal');
  assert.deepEqual(scheduledBatches('diagnostic'), specs);
  assert.deepEqual(
    specs.map((spec) => taskKeys(spec).length),
    [18, 102, 7],
  );
  assert.equal(new Set(specs.flatMap(taskKeys)).size, 127);
  const rows = specs.flatMap(
    (spec) =>
      validateReport(fixture(spec).report, spec, fixture(spec).frozen, 0)
        .results,
  );
  assert.equal(rows[0].draftLatencyMs, 100);
  assert.equal(rows[0].latencyMs, 125);
  assert.deepEqual(
    Object.values(groupViews(rows)).map((v) => v.length),
    [12, 9],
  );
  const focused = scheduledBatches('focused', { cases: ['regression/S06'] });
  assert.deepEqual(
    focused.map(({ ids, repeat }) => [ids, repeat]),
    [
      [['S06', 'S07', 'A01'], 3],
      [['SE07'], 1],
    ],
  );
  assert.throws(() => scheduledBatches('focused'), /requires known/);
  assert.throws(
    () => scheduledBatches('focused', { cases: ['regression/bogus'] }),
    /requires known/,
  );
  assert.deepEqual(
    scheduledBatches('calibration').map(({ name }) => name),
    ['development', 'holdout'],
  );
  assert.ok(command(specs[0], 'out').includes('--no-cache'));
  assert.equal(fullBatches.length, 3);
});

test('S06 distinguishes new revisions and corrected inputs from identical failures in one revision', () => {
  const spec = {
    ...scheduledBatches('diagnostic')[1],
    ids: ['S06'],
    repeat: 1,
  };
  const { report, frozen } = fixture(spec);
  const metadata = report.results.results[0].response.metadata;
  metadata.writeTools = ['grow_contract'];
  const events = metadata.toolCalls;
  const add = (name, rawInput, status, rawOutput) => {
    const toolCallId = String(events.length);
    events.push(
      { sessionUpdate: 'tool_call', toolCallId, name, rawInput },
      { sessionUpdate: 'tool_call_update', toolCallId, status, rawOutput },
    );
    metadata.turnEnds[0] = events.length;
  };
  const save = (revision) => ({
    success: true,
    saveStatus: 'saved',
    undoable: true,
    revision,
    appliedCommands: ['grow_contract'],
  });
  const read = () => validateReport(report, spec, frozen, 0).results[0];
  const fail = (input) => add('grow_contract', input, 'failed', 'rejected');
  fail({ a: 1, b: 2 });
  add('read', {}, 'completed', 'seen');
  fail({ b: 2, a: 1 });
  fail({ a: 1, b: 3 });
  add('grow_contract', { a: 2 }, 'completed', JSON.stringify(save(1)));
  fail({ a: 1, b: 2 });
  add('grow_contract', { a: 3 }, 'completed', save(2));
  const row = read();
  assert.equal(row.progressUpdates, 2);
  assert.equal(row.toolFailures, 4);
  assert.equal(row.repeatedFailures, 1);
  assert.equal(row.maxCallsWithoutProgress, 4);
  assert.equal(row.success, true);
  for (const invalid of [
    'bad JSON',
    save(1),
    save(3),
    { ...save(2), saveStatus: 'pending' },
    { ...save(2), appliedCommands: ['other'] },
  ]) {
    events.at(-1).rawOutput = invalid;
    assert.equal(read().progressUpdates, null);
  }
  events.at(-1).rawOutput = save(2);
  delete events[0].rawInput;
  assert.equal(read().repeatedFailures, null);
});

test('retains failed attempts and routes through blind consensus and human adjudication without regenerating', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'blind-integration-'));
  t.after(() => rmSync(directory, { force: true, recursive: true }));
  const specs = scheduledBatches('focused', { cases: ['regression/C09'] });
  const [spec] = specs;
  const { report, frozen } = fixture(spec, 'regression/C09/2');
  const source = report.results.results.find((row) => !row.success);
  const grade = source.gradingResult.componentResults[1];
  const blindInput = {
    messages: 'fixed',
    requirements: [{ checkId: 'reply.1', requirement: 'required' }],
    request: 'request',
    turns: [],
    answer: 'answer',
  };
  frozen.get('regression/C09').judgeInput = () => blindInput;
  const replyJudgment = {
    verdict: 'invalid',
    checks: [],
    raw: 'private judge text',
  };
  const attempts = [1, 2, 3].map((attempt) => ({
    attempt,
    replyJudgment,
    requestedModel: grader,
    judgeCost: 0.01,
    cachedResponse: false,
    judgeRoute: route,
    inputSha256: sha256('fixed'),
    errorKind: 'invalid-output',
    tokensUsed: { total: 10 },
  }));
  Object.assign(grade.metadata, {
    replyJudgment,
    judgeAttempts: attempts,
    judgeCost: 0.03,
    cachedResponse: false,
  });
  attempts[0].inputSha256 = sha256('changed');
  assert.throws(() => validateReport(report, spec, frozen, 100), /input/);
  attempts[0].inputSha256 = sha256('fixed');
  const status = {
    stage: 'focused',
    runId: 'prior',
    checkout: directory,
    inputDigests: {},
    revision: 'pinned',
    finishedAt: 'done',
    batches: [],
    selection: specs.map(({ suite, ids, repeat, concurrency }) => ({
      suite,
      ids,
      repeat,
      concurrency,
    })),
  };
  await runSuites({
    specs,
    dir: directory,
    status,
    frozen,
    save: t.mock.fn(),
    execute: async (name) => {
      const item = { name, exitCode: 100 };
      status.batches.push(item);
      writeFileSync(join(directory, name + '.json'), JSON.stringify(report));
      return item;
    },
  });
  assert.equal(status.pendingBlindReviews, 1);
  assert.equal(status.batches[0].judgeUsage.requests, 5);
  assert.equal(status.batches[0].judgeUsage.tokens, 50);
  assert.equal(status.batches[0].judgeUsage.finalInvalid, 1);
  assert.ok(!JSON.stringify(status).includes('private judge text'));
  writeFileSync(join(directory, 'status.json'), JSON.stringify(status));
  const folder = join(directory, 'blind-review');
  const [{ id }] = JSON.parse(readFileSync(join(folder, 'alpha/input.json')));
  const review = () =>
    inspectReviewedRun(
      directory,
      undefined,
      { revision: 'pinned', checkout: directory, stage: 'replay' },
      frozen,
      folder,
    );
  const check = {
    checkId: 'reply.1',
    verdict: 'pass',
    reason: 'verified',
    excerpt: 'answer',
    missing: null,
  };
  const vote = (reviewer, confirmation) =>
    writeFileSync(
      join(folder, reviewer, 'votes.json'),
      JSON.stringify([{ reviewer, id, checks: [confirmation], costUsd: 0.1 }]),
    );
  vote('alpha', check);
  vote('beta', check);
  const result = review();
  assert.equal(result.original.gate, 'invalid');
  assert.equal(result.reviewed.gate, 'completed');
  assert.equal(result.reviewed.suites[0].passed, 3);
  assert.equal(result.reviewed.suites[0].rawPassed, 2);
  assert.equal(result.reviewed.usage.reviewCost, 0.2);
  assert.equal(result.reviewed.judgeReliability.finalInvalid, 1);
  vote('beta', { ...check, verdict: 'uncertain' });
  assert.equal(review().reviewed.gate, 'blocked');
  assert.deepEqual(review().pendingHuman, [{ id, checkId: 'reply.1' }]);
  writeFileSync(
    join(folder, 'human.json'),
    JSON.stringify([{ id, reviewer: 'domain', ...check }]),
  );
  assert.equal(review().reviewed.suites[0].passed, 3);
  writeFileSync(join(directory, spec.name + '.json'), 'changed');
  assert.throws(review, /changed/);
});

test('requires explicit evidence to distinguish omissions from contradictions', () => {
  const spec = scheduledBatches('diagnostic')[1];
  const { report, frozen } = fixture(spec, 'regression/S06/0');
  const item = report.results.results.find((row) => !row.success).gradingResult
    .componentResults[1].metadata.replyJudgment.checks[0];
  const read = () =>
    validateReport(report, spec, frozen, 100).results.find(
      (row) => !row.success,
    ).reply.checks[0];
  assert.equal(read().omission, false);
  delete item.failureKind;
  assert.throws(read, /Inconsistent reply judgment/);
  item.missing = '签发方';
  item.excerpt = null;
  assert.throws(read, /Inconsistent reply judgment/);
  item.failureKind = 'omission';
  assert.equal(read().omission, true);
  item.failureKind = 'contradiction';
  assert.throws(read, /Inconsistent reply judgment/);
});

test('native reports reject missing and duplicate rows, cached runs, wrong routes and unexplained exits', () => {
  const spec = scheduledBatches('diagnostic')[1];
  const { report, frozen } = fixture(spec, 'regression/S06/0');
  const result = validateReport(report, spec, frozen, 100);
  assert.equal(result.results.find(({ success }) => !success).caseId, 'S06');
  assert.equal(result.results[0].repeatIndex, 2);
  assert.throws(
    () => validateReport(report, spec, frozen, 0),
    /unexplained exit/,
  );
  for (const [update, error] of [
    [(r) => r.results.results.pop(), /Missing trials/],
    [(r) => r.results.results.push(r.results.results[0]), /duplicate trial/],
    [
      (r) => {
        r.runtimeOptions.cache = true;
      },
      /suite configuration/,
    ],
    [
      (r) => {
        r.results.results[0].testCase.options.provider.id = 'different';
      },
      /Unexpected input/,
    ],
    [
      (r) => {
        r.results.results[0].vars.criterion = 'changed';
      },
      /Unexpected input/,
    ],
  ]) {
    const mutated = structuredClone(report);
    update(mutated);
    assert.throws(() => validateReport(mutated, spec, frozen, 100), error);
  }
  assert.deepEqual(judgeUsage(report).routes, [
    { ...route, judgments: 102, tokens: 1020 },
  ]);
});

for (const fault of [false, true])
  test(`diagnostic collects independent suites after a ${fault ? 'subprocess fault' : 'valid A failure'}`, async (t) => {
    const { run, output, root } = setup(t);
    const specs = scheduledBatches('diagnostic');
    const frozen = new Map();
    const batchData = new Map(
      specs.map((spec) => {
        const data = fixture(spec, 'regression/S06/0');
        for (const [id, entry] of data.frozen) frozen.set(id, entry);
        return [spec.name, data.report];
      }),
    );
    await run(async (_batch, status, _execute, save) => {
      const execute = async (name, _root, args) => {
        const report = batchData.get(name);
        const failed = fault && name === 'regression';
        const item = {
          name,
          exitCode: failed ? 9 : report.results.stats.failures ? 100 : 0,
        };
        if (!failed) writeFileSync(args.at(-1), JSON.stringify(report));
        status.batches.push(item);
        return item;
      };
      const rows = await runSuites({
        specs,
        dir: output,
        root,
        status,
        execute,
        frozen,
        save,
      });
      assert.equal(rows.length, fault ? 25 : 127);
      assert.ok(rows.some(({ suite }) => suite === 'staged-evolution'));
      assert.equal(
        rows.find((row) => key(row) === 'regression/S06/0')?.success,
        fault ? undefined : false,
      );
      assert.equal(status.unexecuted.length, fault ? 102 : 0);
      return fault ? 'invalid' : 'completed';
    });
    assert.equal(
      JSON.parse(readFileSync(join(output, 'status.json'))).gate,
      fault ? 'invalid' : 'completed',
    );
  });

test('PR engineering selection retains eval tests and falls back on unverified coverage', (t) => {
  const { git, root, revision: base } = setup(t, 'local');
  const repository = git('rev-parse', '--show-toplevel');
  const bin = join(dirname(root), 'bin');
  mkdirSync(bin);
  writeFileSync(
    join(bin, 'pnpm'),
    '#!/usr/bin/env node\nprocess.stdout.write(process.env.NX_SELECTION);\n',
    { mode: 0o700 },
  );

  const merge = (file) => {
    const path = join(repository, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, 'candidate');
    git('add', file);
    const tree = git('write-tree');
    const head = git('commit-tree', tree, '-p', base, '-m', 'head');
    return git('commit-tree', tree, '-p', base, '-p', head, '-m', 'merge');
  };
  const select = (revision, comparisonBase, output) =>
    affectedEngineeringTests(root, revision, comparisonBase, {
      PATH: `${bin}:${process.env.PATH}`,
      NX_SELECTION: output,
    });

  const candidate = merge('libs/evidence-agent/src/agent.ts');
  const affected = '["desktop","evidence-agent","cli"]';
  assert.deepEqual(select(candidate, base, affected), [
    'evidence-agent',
    'evidence-evals',
    'cli',
  ]);
  assert.equal(select(candidate, candidate, affected), null);
  assert.equal(select(base, base, affected), null);
  assert.equal(select(candidate, base, '["cli"]'), null);
  assert.equal(select(candidate, base, 'invalid Nx output'), null);
  assert.equal(
    select(
      merge('libs/evidence-model-core/tests/fixtures/example.json'),
      base,
      '["evidence-agent","evidence-model-core"]',
    ),
    null,
  );
  assert.equal(select(merge('nx.json'), base, affected), null);
});

test('binds every internal model fixture and material by relative path and bytes', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'gate-digest-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const src = new URL('../../', import.meta.url);
  const lib = join(root, 'libs/evidence-evals');
  for (const dir of ['tests/fixtures', 'promptfoo/materials']) {
    mkdirSync(join(lib, dir), { recursive: true });
    cpSync(new URL(dir, src), join(lib, dir), { recursive: true });
  }
  const digest = () => fixtureDigest(root);
  const original = digest();
  const model = join(lib, 'tests/fixtures/settlement.json');
  const modelBytes = readFileSync(model);
  writeFileSync(model, Buffer.concat([modelBytes, Buffer.from(' ')]));
  assert.notEqual(digest(), original);
  writeFileSync(model, modelBytes);
  const material = join(lib, 'promptfoo/materials/S06.txt');
  const materialBytes = readFileSync(material);
  writeFileSync(material, Buffer.concat([materialBytes, Buffer.from(' ')]));
  assert.notEqual(digest(), original);
  writeFileSync(material, materialBytes);
  assert.equal(digest(), original);
  rmSync(model);
  assert.throws(digest, /settlement\.json/);
  symlinkSync(material, model);
  assert.throws(digest, /symbolic link/);
});

for (const [scenario, expected] of [
  ['unchanged', 'completed'],
  ['drift', 'invalid'],
  ['interrupt', 'interrupted'],
])
  test('isolated execution ' + scenario, async (t) => {
    const { root, output, control, revision, run } = setup(t);
    const action =
      scenario === 'drift'
        ? 'require("node:fs").writeFileSync("input","drift")'
        : scenario === 'interrupt'
          ? 'setTimeout(()=>{}, 10_000)'
          : '';
    const task = run(async (batch) => {
      if (scenario === 'interrupt') setTimeout(() => control.abort(), 30);
      await batch('fixture', root, [process.execPath, '-e', action], {}, () =>
        checkRevision(root, revision),
      );
    });
    if (expected === 'completed') await task;
    else await assert.rejects(task);
    assert.equal(
      JSON.parse(readFileSync(join(output, 'status.json'))).gate,
      expected,
    );
    assert.throws(
      () => journal(output, revision, 'diagnostic', control.signal),
      /EEXIST/,
    );
  });

test('requires explicit authorization and pins the approved judge and generator', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'judge-catalog-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const options = {
    stage: 'calibration',
    authorize: true,
    budget: 'approval-42',
  };
  const environment = {
    OPENAI_API_KEY: 'fixture',
    OPENAI_API_BASE_URL: 'https://judge.example/v1',
  };
  for (const field of ['authorize', 'budget'])
    assert.throws(
      () => approvedConfig({ ...options, [field]: undefined }, environment),
      /requires explicit approval/,
    );
  const { env } = approvedConfig(options, environment);
  assert.equal(env.EVIDENCE_EVAL_GRADER, grader);
  assert.equal(env.EVIDENCE_EVAL_API_KEY, undefined);
  assert.throws(
    () => approvedConfig({ ...options, stage: 'formal' }, environment),
    /requires explicit approval/,
  );
  const file = join(dir, 'models.json');
  writeFileSync(
    file,
    JSON.stringify({
      providers: {
        magpie: {
          baseUrl: environment.OPENAI_API_BASE_URL,
          models: [{ id: model, api: 'openai-responses' }],
        },
      },
    }),
  );
  const generator = approvedConfig(
    { ...options, stage: 'formal' },
    { ...environment, EVIDENCE_PI_AGENT_DIR: dir },
  );
  assert.equal(generator.file, file);
  assert.equal(generator.env.EVIDENCE_EVAL_MODEL, model);
  assert.equal(generator.env.EVIDENCE_EVAL_MAGPIE_USAGE, undefined);
  const digest = 'a'.repeat(64);
  assert.equal(
    approvedConfig(options, {
      ...environment,
      EVIDENCE_EVAL_MAGPIE_CALLER_SHA256: digest,
    }).env.EVIDENCE_EVAL_MAGPIE_CALLER_SHA256,
    undefined,
  );
  const local = {
    ...environment,
    EVIDENCE_PI_AGENT_DIR: dir,
    OPENAI_API_BASE_URL: 'http://127.0.0.1:4321/v1',
  };
  assert.throws(() => approvedConfig(options, local), /endpoint mismatch/);
  writeFileSync(
    file,
    readFileSync(file, 'utf8').replace(
      environment.OPENAI_API_BASE_URL,
      local.OPENAI_API_BASE_URL,
    ),
  );
  assert.throws(
    () =>
      approvedConfig(options, {
        ...local,
        EVIDENCE_EVAL_MAGPIE_CALLER_SHA256: 'bad',
      }),
    /caller digest/,
  );
  assert.equal(
    approvedConfig(options, {
      ...local,
      EVIDENCE_EVAL_MAGPIE_CALLER_SHA256: digest,
    }).env.EVIDENCE_EVAL_MAGPIE_CALLER_SHA256,
    digest,
  );
  for (const stage of ['calibration', 'diagnostic', 'formal'])
    assert.equal(
      approvedConfig({ ...options, stage }, local).env
        .EVIDENCE_EVAL_MAGPIE_USAGE,
      '1',
    );
  assert.throws(
    () =>
      approvedConfig(options, {
        ...environment,
        OPENAI_API_BASE_URL: 'http://untrusted.example',
      }),
    /Invalid reference endpoint/,
  );
});
const secondRoute = { provider: 'second', model: 'judge-v1', version: null };
function calibrationFixture(spec) {
  const { report, frozen } = fixture(spec);
  for (const row of report.results.results) {
    const [, caseId] = row.id.split('/');
    const verdict = Number(caseId.slice(1)) % 2 ? 'pass' : 'fail';
    row.testCase.metadata = { expectedJudgeVerdict: verdict };
    row.provider.id = 'evidence-echo:magpie:' + model + ':default:omit-none';
    row.vars = { ...row.vars, answer: 'answer' };
    frozen.get(spec.suite + '/' + caseId).vars = row.vars;
    row.gradingResult.componentResults.shift();
    const { metadata } = row.gradingResult.componentResults[0];
    metadata.judgeRoute = route;
    metadata.replyJudgment.verdict = verdict;
    const check = metadata.replyJudgment.checks[0];
    check.verdict = verdict;
    if (verdict === 'fail') check.failureKind = 'contradiction';
  }
  return { report, frozen };
}

function roundFixture(t, stage, change) {
  const dir = mkdtempSync(join(tmpdir(), 'p5-round-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const specs = scheduledBatches(stage, { cases: ['regression/S06'] });
  const reports = new Map();
  const frozen = new Map();
  for (const spec of [...scheduledBatches('calibration'), ...specs]) {
    const data = spec.echo ? calibrationFixture(spec) : fixture(spec);
    for (const row of data.report.results.results) {
      if (!row.id.startsWith('regression/S06/')) continue;
      const { metadata } = row.response;
      metadata.writeTools = ['write'];
      metadata.toolCalls = [
        { sessionUpdate: 'tool_call', toolCallId: '1', name: 'write' },
        {
          sessionUpdate: 'tool_call_update',
          toolCallId: '1',
          status: 'completed',
          rawOutput: {
            success: true,
            saveStatus: 'saved',
            undoable: true,
            revision: 1,
            appliedCommands: ['write'],
          },
        },
      ];
      metadata.turnEnds = [2];
    }
    for (const [id, item] of data.frozen) frozen.set(id, item);
    change?.(spec.name, data.report);
    reports.set(spec.name, data.report);
  }
  const status = {
    stage,
    runId: 'run-' + stage,
    judgeFingerprint: 'a'.repeat(64),
    batches: [],
    checkout: dir,
    engineering: true,
    authorized: true,
    inputDigests: {},
    selection: specs,
  };
  const execute = async (name, _root, args) => {
    const report = reports.get(name);
    writeFileSync(args.at(-1), JSON.stringify(report), { flag: 'wx' });
    const item = { name, exitCode: report.results.stats.failures ? 100 : 0 };
    status.batches.push(item);
    return item;
  };
  return { dir, status, specs, execute, frozen, save: t.mock.fn() };
}

const roundPolicy = {
  maxCost: 20,
  hp01MaxRegressionBp: { p50: 0, p95: 0 },
  suites: Object.fromEntries(
    fullBatches.map(({ suite }) => [
      suite,
      { minBasisPoints: 10000, maxLostPasses: 0, maxLostPassesPerCase: 0 },
    ]),
  ),
};

test('runs fresh calibration in each business round, verifies native baseline calibration and keeps 127 business tasks', async (t) => {
  const reference = roundFixture(t, 'calibration');
  assert.equal(await runControlledRound(reference, {}), 'completed');
  const approval = reference.status.calibrationEvidence;
  const focused = roundFixture(t, 'focused');
  assert.equal(await runControlledRound(focused, {}), 'completed');
  assert.deepEqual(
    focused.status.batches.slice(0, 2).map((b) => b.name),
    ['development', 'holdout'],
  );
  assert.equal(focused.status.calibrationProgress.expectedTasks, 30);
  assert.equal(focused.status.roundCalibration.runId, focused.status.runId);
  const diagnostic = roundFixture(t, 'diagnostic');
  assert.equal(await runControlledRound(diagnostic, {}), 'completed');
  const prior = diagnostic.status;
  const args = {
    prior,
    directory: diagnostic.dir,
    checkout: diagnostic.dir,
    frozen: diagnostic.frozen,
    approval,
    fingerprint: prior.judgeFingerprint,
  };
  prior.roundCalibration.judgeCost = 999;
  const checked = baselineRound(args);
  assert.deepEqual(checked.routes, [route]);
  assert.equal(checked.judgeCost.toFixed(2), '0.30');
  const baseline = {
    trials: prior.decision.trials.map((row) => ({
      ...row,
      draftLatencyMs: 100,
    })),
  };
  const formal = roundFixture(t, 'formal');
  assert.equal(
    await runControlledRound(formal, {
      approval,
      baseline,
      policy: roundPolicy,
    }),
    'passed',
  );
  assert.equal(formal.status.expectedTasks, 127);
  assert.equal(formal.status.decision.observedTasks, 127);
  assert.equal(formal.status.roundCalibration.runId, formal.status.runId);
  assert.deepEqual(formal.status.roundCalibration.coverage, [
    { ...route, development: 22, holdout: 8 },
  ]);
  assert.equal(formal.status.decision.usage.calibrationCost.toFixed(2), '0.30');
  assert.equal(formal.status.decision.usage.cost.toFixed(2), '14.27');
  const copy = structuredClone(prior);
  copy.calibrationEvidence.development.routes[0].counts.negative++;
  assert.throws(() => baselineRound({ ...args, prior: copy }), /disagrees/);
  writeFileSync(join(diagnostic.dir, 'holdout.json'), ' ', { flag: 'a' });
  assert.throws(() => baselineRound(args), /digest/);
});

test('mixed perfect labels are diagnostic only and cannot authorize or start formal generation', async (t) => {
  const mix = (name, report) => {
    if (name === 'holdout')
      for (const row of report.results.results)
        row.gradingResult.componentResults[0].metadata.judgeRoute = secondRoute;
  };
  const reference = roundFixture(t, 'calibration', mix);
  assert.equal(await runControlledRound(reference, {}), 'blocked');
  const approval = reference.status.calibrationEvidence;
  const diagnostic = roundFixture(t, 'diagnostic', mix);
  assert.equal(await runControlledRound(diagnostic, {}), 'completed');
  const prior = diagnostic.status;
  assert.equal(prior.decision.observedTasks, 127);
  assert.deepEqual(prior.roundCalibration.coverage, [
    { ...route, development: 22, holdout: 0 },
    { ...secondRoute, development: 0, holdout: 8 },
  ]);
  assert.throws(
    () =>
      baselineRound({
        prior,
        directory: diagnostic.dir,
        checkout: diagnostic.dir,
        frozen: diagnostic.frozen,
        approval,
        fingerprint: prior.judgeFingerprint,
      }),
    /22 development/,
  );
  const formal = roundFixture(t, 'formal', mix);
  await assert.rejects(
    runControlledRound(formal, { approval, policy: roundPolicy }),
    /22 development/,
  );
  assert.equal(formal.status.unexecuted.length, 127);
  assert.equal(formal.status.batches.length, 2);
});

test('formal stops before generation on a new calibration route, changed label outcome or missing cost', async (t) => {
  const reference = roundFixture(t, 'calibration');
  await runControlledRound(reference, {});
  const eligibility = {
    approval: reference.status.calibrationEvidence,
    policy: roundPolicy,
  };
  for (const [change, reason] of [
    [
      (_report, grade) =>
        (grade.metadata.judgeRoute = { ...route, version: 'new' }),
      /New judge route/,
    ],
    [(_report, grade) => (grade.metadata.judgeCost = null), /cost evidence/],
    [
      (report, grade) => {
        grade.pass = false;
        grade.metadata.replyJudgment.verdict = 'pass';
        grade.metadata.replyJudgment.checks[0].verdict = 'pass';
        delete grade.metadata.replyJudgment.checks[0].failureKind;
        report.results.results[0].success = false;
        report.results.results[0].failureReason = 1;
        report.results.stats.successes--;
        report.results.stats.failures++;
      },
      /disagrees/,
    ],
  ]) {
    const round = roundFixture(t, 'formal', (name, report) => {
      if (name === 'holdout')
        change(
          report,
          report.results.results[0].gradingResult.componentResults[0],
        );
    });
    await assert.rejects(runControlledRound(round, eligibility), reason);
    assert.equal(round.status.unexecuted.length, 127);
    assert.equal(round.status.batches.length, 2);
  }
});

test('flags new business routes in diagnostics and stops the formal round at the first affected batch', async (t) => {
  const reference = roundFixture(t, 'calibration');
  await runControlledRound(reference, {});
  const change = (name, report) => {
    if (name === 'homepage-presets')
      report.results.results[0].gradingResult.componentResults[1].metadata.judgeRoute =
        { ...route, provider: 'unknown-to-calibration' };
  };
  const diagnostic = roundFixture(t, 'diagnostic', change);
  assert.equal(await runControlledRound(diagnostic, {}), 'completed');
  assert.equal(diagnostic.status.roundCalibration.unverifiedTasks.length, 1);
  const formal = roundFixture(t, 'formal', change);
  const gate = await runControlledRound(formal, {
    approval: reference.status.calibrationEvidence,
    policy: roundPolicy,
    baseline: { trials: [] },
  });
  assert.equal(gate, 'blocked');
  assert.equal(formal.status.decision.observedTasks, 18);
  assert.equal(formal.status.unexecuted.length, 109);
  assert.match(formal.status.stopped.reason, /route/);
});

test('stops formal spending if the first business report has invalid billing evidence', async (t) => {
  const reference = roundFixture(t, 'calibration');
  await runControlledRound(reference, {});
  const formal = roundFixture(t, 'formal', (name, report) => {
    if (name === 'homepage-presets')
      report.results.results[0].gradingResult.componentResults[1].metadata.judgeCost =
        -1;
  });
  await assert.rejects(
    runControlledRound(formal, {
      approval: reference.status.calibrationEvidence,
      policy: roundPolicy,
    }),
    /Invalid judge receipt/,
  );
  assert.equal(formal.status.batches.length, 3);
  assert.equal(formal.status.unexecuted.length, 127);
});

test('stops formal spending when the first business suite lacks a price', async (t) => {
  const reference = roundFixture(t, 'calibration');
  await runControlledRound(reference, {});
  const formal = roundFixture(t, 'formal', (name, report) => {
    if (name === 'homepage-presets')
      delete report.results.results[0].response.cost;
  });
  const gate = await runControlledRound(formal, {
    approval: reference.status.calibrationEvidence,
    policy: roundPolicy,
    baseline: { trials: [] },
  });
  assert.equal(gate, 'blocked');
  assert.match(formal.status.stopped.reason, /cost evidence/);
  assert.equal(formal.status.unexecuted.length, 109);
});

test('invalidates the round if a calibration file changes while business tasks run', async (t) => {
  const context = roundFixture(t, 'diagnostic');
  const execute = context.execute;
  context.execute = async (name, ...args) => {
    if (name === 'homepage-presets')
      writeFileSync(join(context.dir, 'development.json'), ' ', { flag: 'a' });
    return execute(name, ...args);
  };
  await assert.rejects(
    runControlledRound(context, {}),
    /Calibration report changed/,
  );
  assert.equal(context.status.decision, undefined);
});
