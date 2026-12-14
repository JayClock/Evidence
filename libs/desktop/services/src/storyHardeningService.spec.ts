import path from 'node:path';
import { expect, it, vi } from 'vitest';
import { readModelDirectory, openWorkspace } from '@evidence/model-io';
import { pendingHardeningJobs } from '@evidence/model-session';
import {
  runStoryHardening,
  type HardeningCompletion,
} from './storyHardeningService.js';

async function fixture() {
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
  return { rootPath, document, story };
}

it('validates the approved first step of an existing workspace without invoking AI', async () => {
  const { rootPath, document, story } = await fixture();
  const job = pendingHardeningJobs(document)[0]!;
  const complete: HardeningCompletion = vi.fn(async ({ gaps }) => {
    throw new Error(gaps.join('\n'));
  });
  expect(await runStoryHardening(rootPath, document, job, complete)).toEqual({
    ok: true,
    engineering: {},
  });
  expect(complete).not.toHaveBeenCalled();
  expect(story.deliveryRevisions).toBeUndefined();
});

it('keeps the actual compiler failure without a model, after three repairs or when completion throws', async () => {
  const { rootPath, document, story } = await fixture();
  const step = story.steps[0]!;
  document.rules.push({
    type: 'rule',
    id: 'rule.test',
    kind: 'precondition',
    label: '签约条件',
    description: '签约条件',
    contextRef: story.primaryContextRef,
    trigger: { event: 'before_emit', subjectRef: step.workObjectRef },
    expression: 'true',
    resultType: 'bool',
    bindings: {},
    counterexamples: [
      {
        id: 'invalid',
        title: '未满足签约条件',
        storyId: story.id,
        atStepId: step.id,
      },
    ],
  });
  const job = pendingHardeningJobs(document)[0]!;
  const check = (complete?: HardeningCompletion) =>
    runStoryHardening(rootPath, document, job, complete);
  const reason =
    'ACCEPTANCE_INVALID: rule.test/invalid: runtime accepted the counterexample';
  expect(await check()).toEqual({ ok: false, reason, gaps: [reason] });
  const complete = vi.fn(async () => ({}));
  expect(await check(complete)).toEqual({ ok: false, reason, gaps: [reason] });
  expect(complete).toHaveBeenCalledTimes(3);
  expect(
    await check(async () => {
      throw new Error('未配置内置硬化模型');
    }),
  ).toEqual({
    ok: false,
    reason,
    gaps: [reason, '未配置内置硬化模型'],
  });
});

it('reports a stale revision as a structured failure', async () => {
  const { rootPath, document } = await fixture();
  const job = pendingHardeningJobs(document)[0]!;
  document.assumptions![0]!.status = 'ai_assumed';
  const reason = '该步骤的业务口径或校验版本已变化。';
  expect(await runStoryHardening(rootPath, document, job)).toEqual({
    ok: false,
    reason,
    gaps: [reason],
  });
});
