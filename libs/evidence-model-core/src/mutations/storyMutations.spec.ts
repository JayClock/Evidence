import { expect, it } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import {
  resolveStoryFixtures,
  resolveStorySteps,
} from '../trace/storyResolver.js';
import { storyStepRole } from '../trace/storyTree.js';
import { createStory, forkStory, requireStory } from './storyMutations.js';

it('forks a negative story with inherited fixtures and a shared causal prefix', () => {
  const model = createProcurementModel();
  const primary = createPaymentStory();
  const product = model.entities.find(({ key }) => key === 'thing.product')!;
  createStory(model, {
    ...primary,
    fixtures: [{ id: 'product', workObjectRef: product.id, values: {} }],
  });
  const confirmation = primary.steps[2]!;
  forkStory(model, {
    id: 'rejection',
    title: '拒绝确认',
    kind: 'negative',
    forkedFrom: { storyId: primary.id, stepId: 'request' },
    steps: [
      { ...confirmation, basedOn: ['payment#request'], expectedStatus: 409 },
    ],
  });

  const { kind } = requireStory(model, 'rejection');
  expect(kind).toBe('negative');
  expect(resolveStoryFixtures(model, 'rejection')).toMatchObject([
    { ref: 'payment#product', inherited: true },
  ]);
  const steps = resolveStorySteps(model, 'rejection');
  expect(steps.map(({ ref }) => ref)).toEqual([
    'payment#sign',
    'payment#request',
    'rejection#confirm',
  ]);
  expect(steps.map((step) => storyStepRole(kind, step))).toEqual([
    'shared',
    'shared',
    'negative',
  ]);
});
