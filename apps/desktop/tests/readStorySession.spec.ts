import { it, expect } from 'vitest';
import { createReadStorySynthesizer } from '@evidence/agent/browser';
import {
  synthesizeReadStories,
  buildDeliveryRoutes,
  resolveEffectiveRoutes,
} from '@evidence/api/delivery';
import { createModelSession } from '@evidence/model-session';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';

it('maintains companion reads in one undo step and respects an authored role restriction', () => {
  const document = createProcurementModel();
  const story = createPaymentStory();
  const session = createModelSession({
    document,
    maintainReads: createReadStorySynthesizer(synthesizeReadStories),
  });
  session.dispatch({
    operator: 'upsert_stories',
    input: { stories: [{ kind: 'fulfillment', story: story }] },
  });
  const added = session.getDocument();
  const read = added.readStories[0]!;
  expect(read.origin).toBe('ai_derived');
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(document);
  expect(session.redo()).toBe(true);
  const step = read.steps.find((s) => s.readKind === 'canonical_detail')!;
  const authored = {
    ...read,
    origin: 'authored' as const,
    steps: [{ ...step, sequence: 1 }],
  };
  session.dispatch({
    operator: 'upsert_stories',
    input: { stories: [{ kind: 'read', story: authored }] },
  });
  session.dispatch({
    operator: 'upsert_stories',
    input: {
      stories: [
        { kind: 'fulfillment', story: { ...story, title: '修订付款流程' } },
      ],
    },
  });
  const edited = session.getDocument();
  expect(edited.readStories).toContainEqual(authored);
  const projection = resolveEffectiveRoutes(
    edited,
    buildDeliveryRoutes(edited),
  );
  expect(projection.diagnostics).toEqual([]);
  expect(
    projection.effectiveRoutes.find(
      (r) => r.id === `route.read.${step.targetEntityRef}`,
    ),
  ).toMatchObject({
    allowedPartyRoleRefs: [step.actorRef],
    activatedByStories: [read.id],
  });
  session.dispatch({
    operator: 'delete_stories',
    input: { storyIds: [read.id] },
  });
  expect(session.getDocument().readStories.some((s) => s.id === read.id)).toBe(
    false,
  );
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(edited);
});
