import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence-poc/evidence-model-core/testing';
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
    operator: 'fork_story',
    input: {
      id: 'child',
      title: '子故事',
      primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      forkedFrom: {
        storyId: story.id,
        stepId: 'confirm',
        triggerRuleRef: 'rule.payment-completed',
      },
      steps: [{ ...story.steps[2], basedOn: ['payment#confirm'] }],
    },
  });
  const before = fork.document;
  const session = createModelSession({ document: before });
  const rejected: OperatorCommand[] = [
    { operator: 'delete_story', input: { storyId: story.id } },
    {
      operator: 'remove_story_step',
      input: { storyId: story.id, stepId: 'confirm' },
    },
    {
      operator: 'delete_entities',
      input: {
        entityIds: ['462c8452-5d3d-53b2-a9a6-e4450c3c83f1'],
        cascade: true,
      },
    },
    {
      operator: 'reorder_story_steps',
      input: { storyId: story.id, stepIds: ['confirm', 'request', 'sign'] },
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
    operator: 'replace_story',
    input: { story: { ...before.stories[1], title: '逾期' } },
  });
  expect(session.undo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('子故事');
  expect(session.redo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('逾期');
  session.dispatch({ operator: 'delete_story', input: { storyId: 'child' } });
  session.dispatch({
    operator: 'remove_story_step',
    input: { storyId: story.id, stepId: 'confirm' },
  });
  expect(session.getDocument().stories[0].steps).toHaveLength(2);
});
