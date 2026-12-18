import assert from 'node:assert/strict';
import test from 'node:test';
import { channel, cues } from './channel-film.mjs';

const before = {
  third: {
    id: 'journey-subscribe-third-party',
    type: 'journey',
    rootStoryId: 'subscribe-core',
  },
  prepaid: {
    id: 'journey-subscribe-prepaid',
    type: 'journey',
    rootStoryId: 'subscribe-core',
  },
  core: {
    id: 'subscribe-core',
    primaryContextRef: 'origin',
    steps: [{ id: 'bill-1', values: { id: 'bill' } }],
  },
  proof: { id: 'proof', key: 'role.payment-proof' },
  rule: { id: 'rule', type: 'rule', condition: 'same bill' },
};
const after = {
  ...before,
  new: {
    id: 'another-id',
    title: '云桥',
    type: 'journey',
    rootStoryId: 'subscribe-core',
    roleBindings: [
      {
        slotStepRef: 'subscribe-core#payment-proof-slot',
        providerStoryId: 'provider',
        returnStepId: 'issued',
      },
    ],
  },
  provider: {
    id: 'provider',
    primaryContextRef: 'other',
    steps: ['mandate', 'order', 'issued'].map((id, i) => ({
      id,
      sequence: i + 1,
      workObjectRef: id,
      actorRef: 'actor',
      activity: '登记',
      basedOn: ['order'],
      values: { bill_id: 'bill', paid_minor: 3900 },
    })),
  },
  actor: { id: 'actor', label: '渠道' },
  mandate: { id: 'mandate', kind: 'contract', label: '委托' },
  order: { id: 'order', kind: 'fulfillment_request', label: '指令' },
  issued: { id: 'issued', kind: 'fulfillment_confirmation', label: '回执' },
  binding: { kind: 'plays_role', sourceRef: 'issued', targetRef: 'proof' },
};
test('read generated identifiers from the saved provider and require the original payment role and bill', () => {
  assert.equal(
    channel(before, after).proofRef,
    'subscribe-core/@payment-proof-slot/provider#issued',
  );
  for (const mutate of [
    (x) => delete x.third,
    (x) => (x.rule.condition = 'same amount'),
    (x) => (x.provider.primaryContextRef = 'origin'),
    (x) => (x.provider.steps[2].values.bill_id = 'other'),
    (x) => (x.provider.steps[2].values.paid_minor = 3800),
    (x) => (x.binding.targetRef = 'another-role'),
  ]) {
    const invalid = structuredClone(after);
    mutate(invalid);
    assert.throws(() => channel(before, invalid));
  }
});
test('record a ninety-second bilingual film with unique shot names', () => {
  assert.equal(
    cues.reduce((sum, c) => sum + c.seconds, 0),
    90,
  );
  assert.equal(new Set(cues.map((c) => c.id)).size, cues.length);
  for (const cue of cues) assert.equal(cue.zh.length, cue.en.length);
});
