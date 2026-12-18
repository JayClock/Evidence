import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import {
  fullBatches,
  grader,
  model,
} from '../../../../tools/evals/batches.mjs';
import { collectLegacy, legacyQueue } from './rejudge.mjs';
import { sha256 } from './trials.mjs';

const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, data) => writeFileSync(file, JSON.stringify(data));
const project = join(import.meta.dirname, '../..');
const script = join(import.meta.dirname, 'rejudge.mjs');
const exec = promisify(execFile);
const batch = fullBatches.find((batch) => batch.suite === 'staged-evolution');

function row(caseId, index) {
  const doc = {
    manifest: {},
    stories: [],
    entities: [],
    relationships: [],
    rules: [],
    journeys: [],
    readStories: [],
  };
  const invalid = index < 3;
  const output = '原文 ' + index + ' {{ request }}';
  return {
    id: 'id-' + index,
    testCase: {
      description: caseId + ' fixture',
      options: { provider: { id: grader } },
    },
    provider: { id: 'evidence-pi:magpie:' + model + ':default:omit-none' },
    prompt: { raw: '写入' },
    vars: { request: '写入', criterion: '说明写入。', checks: {} },
    response: {
      output,
      tokenUsage: { total: 1, cached: 0 },
      metadata: {
        beforeDocument: doc,
        finalDocument: doc,
        sensorOutcome: { report: { issues: [] } },
        writeTools: [],
        toolCalls: [],
        draftMetrics: { llmTurns: 1 },
        turnSnapshots: [{ turn: 1, document: doc }],
        turnEnds: [0],
        turnOutputs: [output],
      },
    },
    success: !invalid,
    failureReason: invalid ? 1 : 0,
    gradingResult: {
      componentResults: [
        {
          assertion: { type: 'javascript', metric: 'Model and trajectory' },
          pass: true,
          reason: 'fixture',
        },
        {
          assertion: { type: 'javascript', metric: 'Business response' },
          pass: !invalid,
          reason: 'fixture',
          metadata: {
            replyJudgment: {
              verdict: invalid ? 'invalid' : 'pass',
              checks: [],
            },
          },
        },
      ],
    },
  };
}
const report = {
  config: { tags: { suite: batch.suite } },
  runtimeOptions: { repeat: batch.repeat, cache: false },
  results: { stats: { errors: 0 }, results: batch.ids.map(row) },
};

test('recovers only frozen invalid judgments, checks receipts before accepting blind votes', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'p5-rejudge-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'report.json');
  save(file, report);
  const digest = sha256(readFileSync(file));
  const calls = [];
  const server = createServer(async (req, res) => {
    req.setEncoding('utf8');
    let body = '';
    for await (const chunk of req) body += chunk;
    const data = JSON.parse(body);
    assert.equal(req.url, '/v1/responses');
    assert.equal(data.model, model);
    assert.equal(data.store, false);
    const input = JSON.parse(data.input.at(-1).content);
    calls.push(input);
    const valid = calls.length === 1 || calls.length === 3;
    const text = valid
      ? JSON.stringify({
          checks: [
            {
              checkId: 'reply.1',
              verdict: 'pass',
              excerpt: input.answer,
              missing: null,
              reason: 'fixture',
            },
          ],
        })
      : 'bad output';
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        model,
        status: 'completed',
        output: [
          {
            type: 'message',
            role: 'assistant',
            content: [{ type: 'output_text', text }],
          },
        ],
        usage: { input_tokens: 10, output_tokens: 4, total_tokens: 14 },
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const baseUrl = 'http://127.0.0.1:' + server.address().port + '/v1';
  save(join(dir, 'models.json'), {
    providers: {
      magpie: { baseUrl, api: 'openai-responses', models: [{ id: model }] },
    },
  });
  const run = (out, ...args) =>
    exec(
      process.execPath,
      [
        script,
        '--report',
        file,
        '--sha256',
        digest,
        '--output',
        join(dir, out),
        ...args,
      ],
      {
        env: {
          ...process.env,
          OPENAI_API_BASE_URL: baseUrl,
          OPENAI_API_KEY: 'fixture',
          EVIDENCE_PI_AGENT_DIR: dir,
        },
      },
    );
  await run('offline');
  const tasks = read(join(dir, 'offline/queue.json')).tasks;
  assert.equal(tasks.length, 3);
  assert.ok(tasks.every((task) => !task.frozen && !task.blindInput));
  await assert.rejects(run('unauthorized', '--authorize'), /budget/);
  assert.equal(calls.length, 0);
  await assert.rejects(
    run('online', '--authorize', '--budget', 'fixture'),
    (err) => {
      assert.equal(err.code, 1, err.stderr);
      return true;
    },
  );
  const online = join(dir, 'online');
  const summaryFile = join(online, 'summary.json');
  const summary = read(summaryFile);
  assert.equal(summary.pending, 1);
  assert.equal(summary.judgeReliability.requests, 8);
  assert.equal(summary.judgeReliability.recovered, 2);
  assert.equal(summary.judgeReliability.judgeCost, null);
  assert.deepEqual(
    calls.map((c) => c.answer),
    [0, 1, 1, 2, 2].map((i) => report.results.results[i].response.output),
  );
  assert.deepEqual(calls[1], calls[2]);
  assert.deepEqual(calls[3], calls[4]);
  for (const reviewer of ['alpha', 'beta']) {
    const folder = join(online, 'blind-review', reviewer);
    const [input] = read(join(folder, 'input.json'));
    save(join(folder, 'votes.json'), [
      {
        id: input.id,
        reviewer,
        costUsd: 0.125,
        checks: [
          {
            checkId: 'reply.1',
            verdict: 'pass',
            excerpt: input.answer,
            missing: null,
            reason: 'fixture',
          },
        ],
      },
    ]);
  }
  await run('review', '--collect', online);
  const review = read(join(dir, 'review/reviews.json'));
  assert.equal(review.reviewed[2].reply.verdict, 'pass');
  assert.equal(review.results[2].reply.verdict, 'invalid');
  assert.equal(review.judgeReliability.finalInvalid, 1);
  assert.equal(review.reviewCost, 0.25);
  assert.deepEqual(review.pendingHuman, []);
  assert.equal(calls.length, 5);
  assert.equal(sha256(readFileSync(file)), digest);
  process.env.PROMPTFOO_DISABLE_TELEMETRY = '1';
  const { judgeInput } = await import(
    join(project, 'dist/promptfoo/judgeAssert.js')
  );
  const queue = legacyQueue(report, digest, judgeInput);
  for (const change of [
    (r) => (r.judgeAttempts[0].judgeCost = 0),
    (r) => (r.rowId = 'other'),
    (r) => (r.reply.verdict = 'pass'),
  ]) {
    const copy = structuredClone(summary);
    change(copy.results[2]);
    save(summaryFile, copy);
    assert.throws(() => collectLegacy(queue, online), /changed recovery/);
  }
  save(summaryFile, summary);
  const receipt = join(online, tasks[2].caseId + '-0.json');
  const grade = read(receipt);
  grade.metadata.judgeAttempts[0].inputSha256 = 'a'.repeat(64);
  save(receipt, grade);
  assert.throws(() => collectLegacy(queue, online), /SHA-256 mismatch/);
  summary.results[2].receiptSha256 = sha256(readFileSync(receipt));
  save(summaryFile, summary);
  assert.throws(() => collectLegacy(queue, online), /changed the input/);
});

test('rejects changed prompts, previously retried judgments and duplicate source rows', () => {
  for (const change of [
    (row) => (row.prompt.raw = 'changed'),
    (row) =>
      (row.gradingResult.componentResults[1].metadata.judgeAttempts = []),
    (row) => (row.id = 'id-1'),
    (row) => (row.vars.frozen = {}),
  ]) {
    const copy = structuredClone(report);
    change(copy.results.results[0]);
    assert.throws(() =>
      legacyQueue(copy, '0'.repeat(64), (answer) => ({
        messages: answer,
        answer,
        request: '写入',
      })),
    );
  }
});
