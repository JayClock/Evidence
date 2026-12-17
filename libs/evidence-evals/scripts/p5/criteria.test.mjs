import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { currentCriteria } from './replay.mjs';
import { replayEcho } from './echo.mjs';
import { sha256 } from './trials.mjs';
import {
  batches,
  command,
  grader,
  model,
  preflight,
  validateReport,
} from '../../../../tools/evals/batches.mjs';

const root = resolve(import.meta.dirname, '../../../..');
const cli = fileURLToPath(
  new URL('entrypoint.js', import.meta.resolve('promptfoo')),
);
const run = promisify(execFile);

test('native Promptfoo sends the same resolved rubric on production, calibration, holdout and frozen paths', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'criteria-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  preflight(root, parse);
  const criteria = currentCriteria();
  const requests = [];
  const negatives = new Set();
  const server = createServer(async (req, res) => {
    let body = '';
    req.setEncoding('utf8');
    for await (const chunk of req) body += chunk;
    const { model: requested, input: messages } = JSON.parse(body);
    assert.equal(requested, 'codex/gpt-6.2-sol');
    assert.equal(req.url, '/v1/responses');
    requests.push(messages);
    const pass = !negatives.has(
      messages.at(-1).content.split('待评回复：').at(-1),
    );
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        model: requested,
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
  const env = {
    HOME: dir,
    PATH: process.env.PATH,
    OPENAI_API_KEY: 'fixture',
    OPENAI_API_BASE_URL: baseUrl,
    EVIDENCE_EVAL_GRADER: grader,
    EVIDENCE_EVAL_PROVIDER: 'magpie',
    EVIDENCE_EVAL_MODEL: model,
    PROMPTFOO_DISABLE_UPDATE: '1',
    PROMPTFOO_DISABLE_TELEMETRY: '1',
  };
  const expected = [];
  const system = JSON.parse(
    await readFile(
      join(root, 'libs/evidence-evals/promptfoo/rubric-prompt.txt'),
      'utf8',
    ),
  )[0];
  const add = ({ criterion, request, answer }) =>
    expected.push(
      '评分标准：' +
        criterion +
        '\n用户本轮请求：' +
        request +
        '\n后续输入：\n待评回复：' +
        answer,
    );
  const fixture = join(dir, 'fixture.mjs');
  await writeFile(
    fixture,
    `export default class Fixture {
      id() { return 'fixture'; }
      async callApi() { return { output: 'fixture' }; }
    }`,
  );
  for (const batch of batches.filter((b) => b.echo || b.filter)) {
    const output = join(dir, batch.name + '.json');
    const args = command(batch, output).slice(3);
    if (batch.echo) {
      const cases = parse(
        await readFile(
          join(
            root,
            'libs/evidence-evals/promptfoo/cases/' + batch.suite + '.yaml',
          ),
          'utf8',
        ),
      );
      for (const item of cases) {
        const source =
          criteria.get(item.description.split(' ')[1]) ?? item.vars;
        add({ ...source, answer: item.vars.answer });
        if (item.assert[0].type === 'not-llm-rubric')
          negatives.add(item.vars.answer);
      }
    } else {
      // Keep the suite, cases and assertions. Replace only generation.
      args.push('--providers', 'file://' + fixture);
      for (const id of batch.ids)
        for (let i = 0; i < batch.repeat; i++)
          add({ ...criteria.get(id), answer: 'fixture' });
    }
    try {
      await run(process.execPath, [cli, ...args], { cwd: root, env });
    } catch (e) {
      // The synthetic answer has no model snapshot, so native sensors must reject it.
      if (batch.echo || e.code !== 100) throw e;
    }
    const report = JSON.parse(await readFile(output, 'utf8'));
    if (batch.echo)
      assert.equal(validateReport(report, batch).passed, batch.ids.length);
    else
      assert.ok(
        report.results.results.every(
          (r) => r.response?.output === 'fixture' && !r.success,
        ),
      );
  }
  const trials = [...criteria.entries()].map(
    ([caseId, { criterion, request }]) => ({
      caseId,
      suite: 'fixed',
      repeatIndex: 0,
      answer: 'fixed ' + caseId,
      criterion,
      request,
      type: 'llm-rubric',
    }),
  );
  trials.forEach(add);
  await replayEcho(trials, { outputDir: join(dir, 'fixed'), baseUrl });
  for (const messages of requests) {
    assert.equal(messages.length, 2);
    assert.deepEqual(messages[0], system);
  }
  assert.deepEqual(
    requests.map((m) => sha256(m[1].content)).sort(),
    expected.map(sha256).sort(),
  );
});
