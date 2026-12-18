import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { grader } from '../../../../tools/evals/batches.mjs';
import { judgeAttempts } from '../../../../tools/evals/judge-attempts.mjs';

for (const scoped of [false, true])
  test(
    'matches local Promptfoo usage with ' +
      (scoped ? 'a scoped key' : 'direct routing headers'),
    async (t) => {
      const home = await mkdtemp(join(tmpdir(), 'judge-usage-'));
      t.after(() => rm(home, { recursive: true, force: true }));
      const server = createServer((req, res) => {
        assert.equal(req.url, '/v1/responses');
        req.resume();
        res.writeHead(200, {
          'content-type': 'application/json',
          ...(scoped
            ? {}
            : {
                'x-magpie-provider': 'fixture',
                'x-magpie-model': 'fixture/model',
              }),
        });
        const text = JSON.stringify({
          checks: [
            {
              checkId: 'reply.1',
              verdict: 'pass',
              reason: 'seen',
              excerpt: 'answer',
              missing: null,
            },
          ],
        });
        res.end(
          JSON.stringify({
            id: 'resp_fixture',
            model: scoped ? 'group/auto-gpt-6-2-sol' : 'auto/gpt-6.2-sol',
            status: 'completed',
            output: [
              {
                type: 'message',
                role: 'assistant',
                content: [{ type: 'output_text', text }],
              },
            ],
            usage: {
              input_tokens: 30,
              input_tokens_details: { cached_tokens: 10 },
              output_tokens: 4,
              total_tokens: 34,
            },
          }),
        );
      });
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      t.after(() => server.close());
      await writeFile(
        join(home, 'magpie'),
        [
          '#!/bin/sh',
          'test -z "$OPENAI_API_KEY$EVIDENCE_EVAL_API_KEY" || exit 1',
          'test "$*" = "usage --csv --last 10m" || exit 2',
          'echo "response_id,agent,provider,model,served_model,endpoint,status,rejected,input_tokens,cache_read_tokens,cache_write_tokens,output_tokens,cost_usd,caller_key_id,caller_key_name,requested_model,swapped"',
          scoped
            ? 'echo "resp_fixture,temporary,fixture,gpt-6.2-sol,gpt-6.2-sol,/v1/responses,200,false,20,10,0,4,0.025,key-id,temporary,group/auto-gpt-6-2-sol,false"'
            : 'echo "resp_fixture,ChatGPT,fixture,model,model,/v1/responses,200,false,20,10,0,4,0.025,,,,false"',
        ].join('\n'),
        { mode: 0o700 },
      );
      const previous = process.env;
      process.env = {
        ...previous,
        HOME: home,
        PATH: home + delimiter + previous.PATH,
        OPENAI_API_BASE_URL:
          'http://127.0.0.1:' + server.address().port + '/v1',
        OPENAI_API_KEY: 'fixture',
        EVIDENCE_EVAL_API_KEY: 'fixture',
        EVIDENCE_EVAL_MAGPIE_USAGE: '1',
        PROMPTFOO_DISABLE_TELEMETRY: '1',
        PROMPTFOO_DISABLE_UPDATE: '1',
        PROMPTFOO_CACHE_ENABLED: 'false',
      };
      if (scoped)
        process.env.EVIDENCE_EVAL_MAGPIE_CALLER_SHA256 = createHash('sha256')
          .update('key-id')
          .digest('hex');
      else delete process.env.EVIDENCE_EVAL_MAGPIE_CALLER_SHA256;
      t.after(() => {
        process.env = previous;
      });
      const { judgeFrozenReply } = await import(
        '../../dist/promptfoo/judgeAssert.js'
      );
      const grade = await judgeFrozenReply(
        'answer',
        {
          vars: { request: 'ask', criterion: 'reply' },
          test: {
            options: {
              provider: { id: grader, config: { store: false, maxRetries: 0 } },
            },
          },
        },
        1,
      );
      const [attempt] = judgeAttempts(grade, { grader, echo: true });
      assert.equal(grade.pass, true);
      assert.deepEqual(attempt.judgeReceipt, {
        source: 'magpie-usage',
        provider: 'fixture',
        model: scoped ? 'fixture/gpt-6.2-sol' : 'fixture/model',
        responseSha256: createHash('sha256')
          .update('resp_fixture')
          .digest('hex'),
        prompt: 30,
        completion: 4,
        readTokens: 10,
        writeTokens: 0,
        costUsd: 0.025,
      });
      assert.equal(grade.metadata.judgeCost, 0.025);
      assert.ok(!JSON.stringify(grade).includes('resp_fixture'));
    },
  );
