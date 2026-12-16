import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkedJson, indexTrials, pairCalls, sha256 } from './trials.mjs';
import { compare, currentCriteria, merge } from './replay.mjs';

function fixture() {
  const doc = {
    manifest: {},
    stories: [],
    entities: [],
    relationships: [],
    rules: [],
    journeys: [],
    readStories: [],
  };
  const row = {
    testCase: { description: 'A01 fixture' },
    success: true,
    failureReason: 0,
    repeatIndex: 0,
    vars: {
      request: 'request',
      criterion: 'yes',
      checks: { noWriteToolsCalled: true },
    },
    gradingResult: {
      componentResults: ['javascript', 'llm-rubric'].map((type) => ({
        pass: true,
        reason: 'ok',
        assertion: { type },
      })),
    },
    response: {
      output: '{{answer}}',
      tokenUsage: { total: 100, cached: 40 },
      metadata: {
        beforeDocument: doc,
        finalDocument: doc,
        turnSnapshots: [{ turn: 1, document: doc }],
        turnEnds: [0],
        turnOutputs: ['{{answer}}'],
        sensorOutcome: { report: { issues: [] } },
        toolCalls: [],
        writeTools: [],
        draftMetrics: { llmTurns: 1 },
      },
    },
  };
  return row;
}
function index(...rows) {
  return indexTrials(
    { results: { results: rows, stats: { errors: 0 } } },
    'example',
    ['A01'],
    1,
  );
}
test('checks bytes and exact keys before replay', () => {
  const data = Buffer.from('{}');
  assert.deepEqual(checkedJson(data, sha256(data), 'source'), {});
  assert.throws(() => checkedJson(data, sha256('other'), 'source'), /SHA-256/);
  assert.throws(() => index(), /Missing trials/);
  assert.throws(() => index(fixture(), fixture()), /duplicate/);
  const row = fixture();
  row.gradingResult.componentResults.pop();
  assert.throws(() => index(row), /assertions/);
  assert.equal(currentCriteria().size, 7);
});
test('passes the entire response by identity and preserves caching, no fabricated defaults', () => {
  const row = fixture();
  const vars = { checks: { fixture: true } };
  const criteria = new Map([['A01', vars]]);
  const [result] = compare(
    index(row),
    (text, ctx) => ({
      pass:
        text === row.response.output &&
        ctx.providerResponse === row.response &&
        ctx.vars === vars,
    }),
    criteria,
  );
  assert.equal(result.js.pass, true);
  assert.equal(result.usage.cached, 40);
  for (const field of [
    'toolCalls',
    'beforeDocument',
    'finalDocument',
    'sensorOutcome',
    'turnSnapshots',
    'turnEnds',
    'turnOutputs',
    'draftMetrics',
    'writeTools',
    'cached',
  ]) {
    const missing = fixture();
    delete missing.response.metadata[field];
    delete missing.response.tokenUsage[field];
    let calls = 0;
    const [r] = compare(index(missing), () => calls++, criteria);
    assert.equal(r.status, 'unscorable', field);
    assert.equal(calls, 0);
  }
});
test('pairs interleaved receipts by id and keeps failed attempts after success', () => {
  const call = (toolCallId) => ({
    toolCallId,
    name: 'save',
    sessionUpdate: 'tool_call',
  });
  const end = (toolCallId, status) => ({
    toolCallId,
    sessionUpdate: 'tool_call_update',
    status,
    rawOutput: '{}',
  });
  assert.deepEqual(
    pairCalls([
      call('a'),
      call('b'),
      end('b', 'completed'),
      end('a', 'failed'),
    ]).map((c) => c.status),
    ['failed', 'completed'],
  );
  assert.throws(
    () => pairCalls([call('a'), end('b', 'completed')]),
    /Unpaired/,
  );
  assert.throws(() => pairCalls([call('a')]), /Incomplete/);
});
test('merges scores only by complete trial key', () => {
  const rows = [0, 1].map((repeatIndex) => ({
    suite: 'A',
    caseId: 'C',
    repeatIndex,
  }));
  const scores = rows.map((r) => ({
    ...r,
    pass: r.repeatIndex === 1,
    reason: 'review',
  }));
  merge(rows, 'judge', scores.toReversed());
  assert.equal(rows[0].judge.pass, false);
  assert.throws(() => merge(rows, 'judge', [scores[0]]), /Missing/);
  assert.throws(
    () => merge(rows, 'judge', [scores[1], scores[1]]),
    /duplicate/,
  );
});
