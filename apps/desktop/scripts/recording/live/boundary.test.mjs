import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyBoundary } from './boundary.mjs';
const subscriber = {
  actorRef: 'subscriber',
  targetEntityRef: 'payment',
  readKind: 'canonical_detail',
  sourceStepRef: 'subscribe-core#paid-1',
};
const publisher = { ...subscriber, actorRef: 'publisher' };
const before = {
  subscriber: { type: 'entity', key: 'role.subscriber', id: 'subscriber' },
  agent: { type: 'entity', key: 'role.payment-agent', id: 'agent' },
  payment: {
    type: 'entity',
    key: 'confirmation.subscription-payment',
    id: 'payment',
    attributes: [{ name: 'amount' }],
  },
  journey: { type: 'journey' },
  read: {
    type: 'read_story',
    origin: 'ai_derived',
    steps: [subscriber, publisher],
  },
};
test('check the same receipt and preserve other readers through schema defaults', () => {
  const allowed = { ...subscriber, deniedActorRefs: ['agent'] };
  const after = {
    ...before,
    journey: { type: 'journey', prerequisiteBindings: [] },
    payment: {
      ...before.payment,
      attributes: [{ name: 'amount', keyData: false }],
    },
    read: {
      type: 'read_story',
      origin: 'authored',
      id: 'read.subscription-payment-boundary',
      steps: [allowed, publisher],
    },
  };
  assert.equal(verifyBoundary(before, after).paymentAgent, 'agent');
  for (const steps of [
    [allowed],
    [subscriber, publisher],
    [{ ...allowed, sourceStepRef: 'other#paid' }, publisher],
  ])
    assert.throws(() =>
      verifyBoundary(before, { ...after, read: { ...after.read, steps } }),
    );
  assert.throws(() =>
    verifyBoundary(before, {
      ...after,
      journey: { type: 'journey', prerequisiteBindings: ['other'] },
    }),
  );
});
