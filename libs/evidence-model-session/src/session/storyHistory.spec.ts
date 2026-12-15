import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { executeOperator } from '../operators/execute.js';
import type { OperatorCommand } from '../operators/registry.js';
import { runMutation } from '../testing/runMutation.js';
import { removeAttributeMutator } from '../mutations/attributeMutations.js';
import { deleteRuleMutator } from '../mutations/ruleMutations.js';
import { createModelSession } from './createModelSession.js';

it('rolls back broken dependencies and fork anchors and records edits in session history', () => {
  const document = createProcurementModel();
  const story = createPaymentStory();
  document.stories.push(story);
  const fork = executeOperator(document, {
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          story: {
            type: 'story',
            kind: 'breach_branch',
            ...{
              id: 'child',
              title: '子故事',
              primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
              forkedFrom: {
                storyId: story.id,
                stepId: 'request',
                triggerRuleRef: 'rule.payment-completed',
              },
              steps: [{ ...story.steps[2], basedOn: ['payment#request'] }],
            },
          },
        },
      ],
    },
  });
  const before = fork.document;
  const session = createModelSession({ document: before });
  const rejected: OperatorCommand[] = [
    { operator: 'delete_stories', input: { storyIds: [story.id] } },
    {
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            storyId: story.id,
            steps: { remove: ['request'] },
          },
        ],
      },
    },
    {
      operator: 'delete_entities',
      input: {
        entityRefs: ['462c8452-5d3d-53b2-a9a6-e4450c3c83f1'],
        cascade: true,
      },
    },
    {
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            storyId: story.id,
            steps: { order: ['confirm', 'request', 'sign'] },
          },
        ],
      },
    },
  ];
  for (const command of rejected) {
    expect(() => session.dispatch(command)).toThrow();
    expect(session.getDocument()).toBe(before);
  }
  expect(() =>
    runMutation(before, (draft) =>
      removeAttributeMutator(
        draft,
        '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        'paid_minor_units',
        { cascade: true },
      ),
    ),
  ).toThrow();
  expect(() =>
    runMutation(before, (draft) =>
      deleteRuleMutator(draft, 'rule.payment-completed', { cascade: true }),
    ),
  ).toThrow();
  session.dispatch({
    operator: 'upsert_stories',
    input: {
      stories: [
        { kind: 'fulfillment', story: { ...before.stories[1], title: '逾期' } },
      ],
    },
  });
  expect(session.undo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('子故事');
  expect(session.redo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('逾期');
  session.dispatch({
    operator: 'delete_stories',
    input: { storyIds: ['child'] },
  });
  session.dispatch({
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          storyId: story.id,
          steps: { remove: ['confirm'] },
        },
      ],
    },
  });
  expect(session.getDocument().stories[0].steps).toHaveLength(2);
});
