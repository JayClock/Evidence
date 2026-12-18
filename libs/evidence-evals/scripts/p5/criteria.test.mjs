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
import {
  calibrationBatches,
  fullBatches,
  command,
  grader,
  model,
  preflight,
  validateReport,
} from '../../../../tools/evals/batches.mjs';

import { targeted } from './trials.mjs';
import { replyRequirements } from '../../dist/promptfoo/judgeAssert.js';
const root = resolve(import.meta.dirname, '../../../..');
const cli = fileURLToPath(
  new URL('entrypoint.js', import.meta.resolve('promptfoo')),
);
const run = promisify(execFile);
const inputMatches = (input, row, expected) =>
  input.answer === row.response.output &&
  input.request === expected.vars.request &&
  input.material === expected.vars.material;

test('native Promptfoo preserves structured judgments for all configured calibration cases and production criteria', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'criteria-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const frozen = preflight(root, parse, {
    parseRequirements: replyRequirements,
  });
  const criteria = currentCriteria();
  const seen = [];
  const negatives = new Set();
  const server = createServer(async (req, res) => {
    req.setEncoding('utf8');
    let body = '';
    for await (const chunk of req) body += chunk;
    const { model: requested, input: messages } = JSON.parse(body);
    assert.equal(requested, model);
    assert.equal(req.url, '/v1/responses');
    const input = JSON.parse(messages.at(-1).content);
    assert.ok(input.requirements.length);
    seen.push(input);
    const checks = input.requirements.map(({ checkId }, i) => ({
      checkId,
      ...(i === 0 && negatives.has(input.answer)
        ? { verdict: 'fail', failureKind: 'contradiction' }
        : { verdict: 'pass' }),
      excerpt: input.answer,
      missing: null,
      reason: 'fixture',
    }));
    res.setHeader('content-type', 'application/json');
    res.setHeader('x-magpie-provider', 'fixture-provider');
    res.setHeader('x-magpie-model', 'fixture-backend');
    res.setHeader('x-magpie-model-version', 'fixture-version');
    res.end(
      JSON.stringify({
        model: requested,
        status: 'completed',
        output: [
          {
            type: 'message',
            role: 'assistant',
            content: [
              { type: 'output_text', text: JSON.stringify({ checks }) },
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
  const env = {
    HOME: dir,
    PATH: process.env.PATH,
    OPENAI_API_KEY: 'fixture',
    OPENAI_API_BASE_URL: `http://127.0.0.1:${server.address().port}/v1`,
    EVIDENCE_EVAL_GRADER: grader,
    EVIDENCE_EVAL_PROVIDER: 'magpie',
    EVIDENCE_EVAL_MODEL: model,
    // Keep the loopback run isolated when Promptfoo loads the checkout's .env.
    LANGFUSE_PUBLIC_KEY: '',
    LANGFUSE_SECRET_KEY: '',
    EVIDENCE_OTEL_ENDPOINT: '',
    PROMPTFOO_DISABLE_UPDATE: '1',
    PROMPTFOO_DISABLE_TELEMETRY: '1',
  };
  const fixture = join(dir, 'fixture.mjs');
  await writeFile(
    fixture,
    `const document = {
      manifest: { type: 'fm_model', id: 'untitled', name: 'Untitled model', ruleLanguage: 'CEL', entryContextRefs: [] },
      entities: [], relationships: [], rules: [], stories: [], readStories: [], journeys: [],
    };
    export default class Fixture {
      id() { return 'evidence-pi:magpie:${model}:default:omit-none'; }
      async callApi() {
        return { output: 'fixture', tokenUsage: { total: 3, cached: 0 }, cost: 0,
          metadata: { beforeDocument: document, finalDocument: document, sensorOutcome: { report: { issues: [] } },
            toolCalls: [], writeTools: [], turnEnds: [0], turnOutputs: ['fixture'],
            turnSnapshots: [{ turn: 1, document }], draftMetrics: { llmTurns: 1 }
          }
        };
      }
    }`,
  );
  const byCase = new Map();
  const probes = fullBatches
    .filter((batch) => targeted[batch.suite])
    .map((batch) => ({
      ...batch,
      name: `fixture-${batch.suite}`,
      ids: targeted[batch.suite],
      filter: true,
    }));
  for (const batch of [...calibrationBatches, ...probes]) {
    const output = join(dir, batch.name + '.json');
    const args = command(batch, output).slice(3);
    const start = seen.length;
    if (batch.echo) {
      const cases = parse(
        await readFile(
          join(
            root,
            'libs/evidence-evals/promptfoo/cases',
            batch.suite + '.yaml',
          ),
          'utf8',
        ),
      );
      for (const item of cases) {
        if (item.metadata.expectedJudgeVerdict === 'fail')
          negatives.add(item.vars.answer);
        const target = item.description.split(' ')[1];
        if (criteria.has(target)) byCase.set(item.vars.answer, target);
      }
    } else args.push('--providers', 'file://' + fixture);
    let exitCode = 0;
    try {
      await run(process.execPath, [cli, ...args], { cwd: root, env });
    } catch (error) {
      if (batch.echo || error.code !== 100) throw error;
      exitCode = error.code;
    }
    const report = JSON.parse(await readFile(output, 'utf8'));
    const validated = validateReport(report, batch, frozen, exitCode);
    if (batch.echo) assert.equal(validated.passed, batch.ids.length);
    else
      assert.equal(validated.results.length, batch.ids.length * batch.repeat);
    const rows = report.results.results;
    assert.equal(rows.length, batch.ids.length * batch.repeat);
    const calls = seen.slice(start);
    assert.equal(calls.length, rows.length);
    for (const row of rows) {
      const grade = row.gradingResult.componentResults.find(
        (c) => c.assertion.metric === 'Business response',
      );
      assert.ok(grade.metadata.replyJudgment.checks.length);
      assert.deepEqual(grade.metadata.judgeRoute, {
        provider: 'fixture-provider',
        model: 'fixture-backend',
        version: 'fixture-version',
      });
      const id = batch.echo
        ? byCase.get(row.response.output)
        : row.testCase.description.split(' ')[0];
      const original = criteria.get(id);
      const input = calls.find(
        (item) =>
          inputMatches(
            item,
            row,
            frozen.get(
              `${batch.suite}/${row.testCase.description.split(' ')[0]}`,
            ),
          ) &&
          item.requirements.map(({ requirement }) => requirement).join('\n') ===
            grade.metadata.replyJudgment.checks
              .map(
                ({ checkId }) =>
                  item.requirements.find((r) => r.checkId === checkId)
                    ?.requirement,
              )
              .join('\n') &&
          (!original ||
            item.requirements.every(({ requirement }) =>
              original.criterion.includes(requirement),
            )),
      );
      assert.ok(input, id ?? row.testCase.description);
      if (original) assert.equal(input.request, original.request);
    }
  }
});
