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

it('forks a breach story with inherited fixtures and a shared causal prefix', () => {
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
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    forkedFrom: { storyId: primary.id, stepId: 'request' },
    steps: [{ ...confirmation, basedOn: ['payment#request'] }],
  });

  const { kind } = requireStory(model, 'rejection');
  expect(kind).toBe('breach_branch');
  expect(resolveStoryFixtures(model, 'rejection')).toMatchObject([
    { ref: 'payment#product', origin: 'fork_prefix' },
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
    'breach',
  ]);
});
