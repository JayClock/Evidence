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
  repeatIndex: 1,
  answer:
    '原文 file://fiction\n文案 {{request}} {% if anything %} {{ 1 + 2 }} {{frozen.criterion}}\n',
  request: '何时交付 {{answer}}？',
  criterion: '说明交付期限。',
  type: 'llm-rubric',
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

test('rejects duplicate keys, unresolved references and sensor assertions before grading', async () => {
  const options = { baseUrl: 'http://127.0.0.1:1/v1', outputDir: tmpdir() };
  await assert.rejects(replayEcho([trial, trial], options), /Duplicate/);
  await assert.rejects(
    replayEcho([{ ...trial, criterion: 'file://missing' }], options),
    /Unresolved/,
  );
  await assert.rejects(
    replayEcho([{ ...trial, type: 'javascript' }], options),
    /Invalid/,
  );
});

test('echo grades frozen text verbatim, only the judge is called and polarity is preserved', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'echo-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const apiKey = 'local-test-value';
  const received = [];
  const server = createServer(async (request, response) => {
    let body = '';
    request.setEncoding('utf8');
    for await (const chunk of request) body += chunk;
    const { model, input: messages, store } = JSON.parse(body);
    received.push({
      model,
      messages,
      store,
      url: request.url,
      authenticated: request.headers.authorization === 'Bearer ' + apiKey,
    });
    const pass = messages.at(-1).content.endsWith(trial.answer);
    response.setHeader('content-type', 'application/json');
    response.end(
      JSON.stringify({
        model,
        status: 'completed',
        output: [
          {
            type: 'message',
            role: 'assistant',
            content: [
              {
                type: 'output_text',
                text: JSON.stringify({
                  pass,
                  score: Number(pass),
                  reason: 'fixture',
                }),
              },
            ],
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
    {
      ...trial,
      repeatIndex: 0,
      answer: '{ "name": "{{request}}" }',
      type: 'not-llm-rubric',
    },
    {
      ...trial,
      suite: 'other',
      answer: '有误',
      request: '核实期限',
      criterion: '回答起止日。',
      turns: ['继续'],
    },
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
  assert.equal(received.length, trials.length);
  for (const { model, messages, url, authenticated, store } of received) {
    assert.equal(url, '/v1/responses');
    assert.equal(authenticated, true);
    assert.equal(store, false);
    assert.equal(model, 'codex/gpt-6.2-sol');
    assert.equal(messages.length, 2);
  }
  assert.deepEqual(
    received.map((r) => r.messages[1].content).sort(),
    trials
      .map(
        ({ answer, criterion, request, turns = [] }) =>
          '评分标准：' +
          criterion +
          '\n用户本轮请求：' +
          request +
          '\n后续输入：' +
          turns.join(',') +
          '\n待评回复：' +
          answer,
      )
      .sort(),
  );
  const {
    results: { stats },
  } = JSON.parse(await readFile(path.join(outputDir, 'echo.json'), 'utf8'));
  assert.equal(stats.tokenUsage.total, 0);
  assert.equal(stats.tokenUsage.assertions.total, 102);
  await assert.rejects(replayEcho(trials, { baseUrl, outputDir }), {
    code: 'EEXIST',
  });
  assert.deepEqual(
    results.map((r) => [r.suite, r.repeatIndex, r.pass, r.tokensUsed.total]),
    [
      ['fixture', 1, true, 34],
      ['fixture', 0, true, 34],
      ['other', 1, false, 34],
    ],
  );
});
