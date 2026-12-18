import assert from 'node:assert/strict';

// Studio materializes these schema defaults on the first save.
export function normalizedFacts(files) {
  const result = structuredClone(files);
  for (const item of Object.values(result)) {
    if (item.type === 'journey' && item.prerequisiteBindings === undefined)
      item.prerequisiteBindings = [];
    if (item.type === 'entity')
      for (const field of item.attributes ?? [])
        if (field.keyData === undefined) field.keyData = false;
  }
  return result;
}
export function verifyBoundary(before, after) {
  const protectedFiles = (files) =>
    Object.fromEntries(
      Object.entries(normalizedFacts(files)).filter(
        ([, item]) =>
          item.type !== 'read_story' ||
          (item.origin === 'authored' &&
            item.id !== 'read.subscription-payment-boundary'),
      ),
    );
  assert.deepEqual(
    protectedFiles(after),
    protectedFiles(before),
    'Unrelated model change',
  );
  const values = Object.values(after);
  const byKey = (key) => {
    const hits = values.filter((v) => v.type === 'entity' && v.key === key);
    assert.equal(hits.length, 1, key);
    return hits[0].id;
  };
  const story = values.find(
    (v) =>
      v.type === 'read_story' && v.id === 'read.subscription-payment-boundary',
  );
  assert.equal(story?.origin, 'authored');
  const target = byKey('confirmation.subscription-payment');
  const subscriber = byKey('role.subscriber');
  const paymentAgent = byKey('role.payment-agent');
  assert(
    story.steps.some(
      (s) =>
        s.targetEntityRef === target &&
        s.actorRef === subscriber &&
        s.readKind === 'canonical_detail' &&
        s.sourceStepRef === 'subscribe-core#paid-1' &&
        s.deniedActorRefs?.includes(paymentAgent),
    ),
    'Missing subscriber read or explicit payment-agent denial',
  );
  const readers = (files) =>
    new Set(
      Object.values(files)
        .filter((i) => i.type === 'read_story')
        .flatMap((i) =>
          i.steps.map((s) =>
            JSON.stringify([
              s.targetEntityRef,
              s.readKind,
              s.halRel,
              s.actorRef,
            ]),
          ),
        ),
    );
  assert.deepEqual(
    readers(after),
    readers(before),
    'Existing read permissions changed',
  );
  return { target, subscriber, paymentAgent };
}
