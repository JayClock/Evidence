import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { replayEcho } from './echo.mjs';

const trial = {
  suite: 'fixture',
  caseId: 'P01',
  repeatIndex: 0,
  answer:
    '原文 file://fiction\n文案 {{request}} {% if anything %} {{ 1 + 2 }}\n',
  request: '何时交付 {{answer}}？',
  criterion: '说明交付期限。\n明确是否提前。',
};

test('requires explicit authorization before sending replies to a real judge', async () => {
  await assert.rejects(
    replayEcho([trial], {
      baseUrl: 'https://invalid.example/v1',
      apiKey: 'fixture',
    }),
    /authorization/,
  );
});

test('rejects duplicate keys, unresolved references and empty input before grading', async () => {
  const options = { baseUrl: 'http://127.0.0.1:1/v1', outputDir: tmpdir() };
  await assert.rejects(replayEcho([trial, trial], options), /Duplicate/);
  await assert.rejects(
    replayEcho([{ ...trial, criterion: 'file://missing' }], options),
    /Unresolved/,
  );
  await assert.rejects(
    replayEcho([{ ...trial, request: '' }], options),
    /Invalid/,
  );
});

test('preserves exact frozen inputs, conflicting judgments and invalid model responses', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'echo-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const apiKey = 'fixture-key';
  const received = [];
  const server = createServer(async (req, res) => {
    req.setEncoding('utf8');
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const { model, input: messages, store } = JSON.parse(raw);
    assert.equal(req.url, '/v1/responses');
    assert.equal(model, 'auto/gpt-6.2-sol');
    assert.equal(req.headers.authorization, 'Bearer ' + apiKey);
    assert.equal(store, false);
    const input = JSON.parse(messages.at(-1).content);
    received.push(input);
    if (input.answer === 'timeout') {
      res.writeHead(400, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify({ error: { message: 'simulated service timeout' } }),
      );
      return;
    }
    const verdict =
      input.answer === 'conflict'
        ? 'fail'
        : input.answer === 'ambiguity'
          ? 'uncertain'
          : 'pass';
    const checks = input.requirements.map(({ checkId }) => ({
      checkId,
      verdict,
      failureKind: verdict === 'fail' ? 'contradiction' : null,
      reason: 'fixture',
      excerpt: input.answer,
      missing: null,
    }));
    if (input.answer === 'missing') checks.pop();
    if (input.answer === 'fabricated') checks[0].excerpt = 'made up';
    const text =
      input.answer === 'broken' ? '{invalid' : JSON.stringify({ checks });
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
        usage: { input_tokens: 30, output_tokens: 4, total_tokens: 34 },
      }),
    );
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const baseUrl = 'http://127.0.0.1:' + server.address().port + '/v1';
  const outputDir = path.join(dir, 'output');
  const trials = [
    trial,
    { ...trial, repeatIndex: 1 },
    ...[
      'conflict',
      'ambiguity',
      'missing',
      'broken',
      'fabricated',
      'timeout',
    ].map((answer) => ({ ...trial, caseId: answer, answer })),
  ];
  const results = await replayEcho(trials, {
    baseUrl,
    outputDir,
    authorized: true,
    apiKey,
  }).catch(async (error) => {
    t.diagnostic(await readFile(path.join(outputDir, 'echo.log'), 'utf8'));
    throw error;
  });
  assert.equal(received.length, trials.length + 4 * 2);
  for (const answer of ['missing', 'broken', 'fabricated', 'timeout']) {
    const sent = received.filter((item) => item.answer === answer);
    assert.equal(sent.length, 3);
    assert.deepEqual(sent, [sent[0], sent[0], sent[0]]);
    const attempts = results.find(
      (item) => item.caseId === answer,
    ).judgeAttempts;
    assert.deepEqual(
      attempts.map((item) => item.attempt),
      [1, 2, 3],
    );
    assert.ok(
      attempts.every((item) => item.replyJudgment.verdict === 'invalid'),
    );
  }
  assert.deepEqual(
    received.find((item) => item.answer === trial.answer),
    {
      requirements: [
        { checkId: 'reply.1', requirement: '说明交付期限。' },
        { checkId: 'reply.2', requirement: '明确是否提前。' },
      ],
      request: trial.request,
      turns: [],
      answer: trial.answer,
    },
  );
  assert.deepEqual(
    results.map(({ verdict, pass }) => [verdict, pass]),
    [
      ['pass', true],
      ['pass', true],
      ['fail', false],
      ['uncertain', false],
      ...Array.from({ length: 4 }, () => ['invalid', false]),
    ],
  );
  assert.deepEqual(results[0].checks, results[1].checks);
  assert.equal(results[0].tokensUsed.total, 34);
  await assert.rejects(replayEcho(trials, { baseUrl, outputDir }), {
    code: 'EEXIST',
  });
});
