import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { readModelDirectory, openWorkspace } from '@evidence/model-io';
import { pendingHardeningJobs } from '@evidence/model-session';
import {
  runStoryHardening,
  type HardeningCompletion,
} from './storyHardeningService.js';

it('validates the approved first step of an existing workspace without invoking AI', async () => {
  const rootPath = path.resolve(
    import.meta.dirname,
    '../../../../examples/commodity-rfp',
  );
  const { document } = await readModelDirectory(openWorkspace(rootPath).model);
  const story = document.stories.find(({ id }) => id === 'direct-order')!;
  document.assumptions = [
    {
      type: 'assumption',
      id: 'assumption.start',
      status: 'user_confirmed',
      impact: 'high',
      category: 'pre_contract_boundary',
      summary: '订单签署后生效',
      rationale: '按签署时点核对',
      currentChoice: '签署时生效',
      alternatives: [
        {
          id: 'deposit',
          label: '付定金后生效',
          businessEffect: '签署后等待定金',
        },
      ],
      targetRefs: [{ storyId: story.id, stepId: story.steps[0]!.id }],
    },
  ];
  const job = pendingHardeningJobs(document)[0]!;
  const complete: HardeningCompletion = vi.fn(async ({ gaps }) => {
    throw new Error(gaps.join('\n'));
  });
  expect(await runStoryHardening(rootPath, document, job, complete)).toEqual(
    {},
  );
  expect(complete).not.toHaveBeenCalled();
  expect(story.deliveryRevisions).toBeUndefined();
});
