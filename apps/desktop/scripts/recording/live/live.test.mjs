import assert from 'node:assert/strict';
import test from 'node:test';
import { authorize } from './index.mjs';
import { model } from './settings.mjs';
import { summarize } from './receipt.mjs';
import { checkReview } from './review.mjs';

test('live runs require a single approved local attended scene', () => {
  const scene = 'draft-review';
  const env = { EVIDENCE_LIVE_SCENE: scene, EVIDENCE_LIVE_ATTENDED: '1' };
  authorize(scene, env);
  for (const override of [
    { CI: 'true' },
    { GITHUB_ACTIONS: '1' },
    { EVIDENCE_LIVE_SCENE: 'late-confirmation' },
    { EVIDENCE_LIVE_ATTENDED: '' },
  ])
    assert.throws(() => authorize(scene, { ...env, ...override }));
  assert.throws(() =>
    authorize('unknown', { ...env, EVIDENCE_LIVE_SCENE: 'unknown' }),
  );
});

function messages(name) {
  const agent = { role: 'assistant', provider: 'magpie', model };
  return [
    {
      ...agent,
      stopReason: 'toolUse',
      content: [
        { type: 'toolCall', name, id: '1' },
        { type: 'toolCall', name: 'get_domain_model', id: '2' },
      ],
    },
    { role: 'toolResult', toolCallId: '1', toolName: name, isError: true },
    {
      role: 'toolResult',
      toolCallId: '2',
      toolName: 'get_domain_model',
      isError: false,
    },
    { ...agent, stopReason: 'stop', content: [{ type: 'text', text: 'done' }] },
  ];
}
test('failed writes and unknown calls remain disqualifying even if the source hash matches', () => {
  for (const name of ['mutate_rules', 'grow_contract', 'unknown'])
    assert.equal(summarize(messages(name)).readOnly, false);
});
test('report failed reads independently from write attempts and omit response content', () => {
  for (const name of [
    'inspect_story',
    'search_model_flows',
    'preflight_model_operator',
  ]) {
    const receipt = summarize(messages(name));
    assert.equal(receipt.readOnly, true);
    assert.equal(receipt.failedReads, 1);
    assert.equal(receipt.successfulReads, 1);
    assert.ok(!JSON.stringify(receipt).includes('done'));
  }
});
test('reject orphan results, duplicate tool IDs, truncated turns, and mixed models', () => {
  for (const mutate of [
    (m) => (m[1].toolCallId = 'missing'),
    (m) => (m[0].content[0].id = '2'),
    (m) => m.pop(),
    (m) => (m[0].model = 'other'),
  ]) {
    const input = messages('inspect_story');
    mutate(input);
    assert.equal(summarize(input).readOnly, false);
  }
});
test('rehearsal must affect only the chosen pending assumption', () => {
  const item = {
    type: 'assumption',
    id: 'a',
    status: 'ai_assumed',
    alternatives: [{ businessEffect: '需要签收' }],
  };
  const before = { item, story: { amount: 4500 } };
  const after = { ...before, item: { ...item, status: 'user_confirmed' } };
  assert.equal(checkReview(before, after, 'a').id, 'a');
  assert.throws(() => checkReview(before, before, 'a'));
  assert.throws(() =>
    checkReview(before, { ...after, story: { amount: 4400 } }, 'a'),
  );
  assert.throws(() => checkReview(before, after, 'other'));
});
