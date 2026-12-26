import {
  createProcurementModel,
  createPaymentStory,
} from '@evidence/model-core/testing';
import {
  analyzeStoryDeleteImpact,
  deleteStoryWithCascadeMutator,
} from './storyCascadeGc.js';
import { assertValidDomainModel } from '@evidence/model-core';

it('previews dependent reads without mutating and requires consent for authored dependencies', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  model.stories.push(story);
  model.readStories.push({
    id: 'read.payment',
    type: 'read_story',
    origin: 'authored',
    title: '付款记录',
    primaryContextRef: story.primaryContextRef,
    prerequisites: [{ storyId: story.id }],
    steps: [
      {
        id: 'read',
        sequence: 1,
        actorRef: story.steps[0]!.actorRef,
        targetEntityRef: story.steps[1]!.workObjectRef,
        readKind: 'canonical_detail',
      },
    ],
  });
  const before = structuredClone(model);
  const impact = analyzeStoryDeleteImpact(model, story.id);
  expect(impact.hardBlockers).toContain('read.payment');
  expect(impact.validationError).toBeUndefined();
  expect(impact.autoRecycle).toContain('rule.payment-completed');
  expect(() => deleteStoryWithCascadeMutator(model, story.id)).toThrow();
  expect(model).toEqual(before);
  deleteStoryWithCascadeMutator(model, story.id, { cascade: true });
  expect(model.readStories).toEqual([]);
  expect(model.entities.some((e) => e.id === story.primaryContextRef)).toBe(
    false,
  );
  assertValidDomainModel(model);
});
it('retains shared requests, pruning only confirmation and dependent generated reads', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  model.stories.push(story, {
    ...story,
    id: 'open',
    steps: story.steps.slice(0, 2),
  });
  model.readStories.push({
    id: 'read.payment',
    type: 'read_story',
    origin: 'ai_derived',
    title: '付款记录',
    primaryContextRef: story.primaryContextRef,
    prerequisites: [{ storyId: story.id }],
    steps: [
      {
        id: 'read',
        sequence: 1,
        actorRef: story.steps[0]!.actorRef,
        targetEntityRef: story.steps[2]!.workObjectRef,
        readKind: 'canonical_detail',
      },
    ],
  });
  deleteStoryWithCascadeMutator(model, story.id);
  expect(model.readStories).toEqual([]);
  expect(
    model.entities.some((e) => e.id === story.steps[1]!.workObjectRef),
  ).toBe(true);
  expect(model.rules.map((r) => r.id)).not.toContain('rule.payment-completed');
  assertValidDomainModel(model);
});
