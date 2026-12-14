import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { createModelSession } from '@evidence/model-session';
import { useBackgroundHardening } from './useBackgroundHardening';

it('keeps the first failure on open and retries once after a settings change', async () => {
  const document = createDesktopStoryFixture();
  const story = document.stories[0]!;
  const step = story.steps[0]!;
  document.assumptions = [
    {
      type: 'assumption',
      id: 'assumption.signing',
      category: 'pre_contract_boundary',
      status: 'user_confirmed',
      impact: 'high',
      summary: '签署即生效',
      rationale: '双方确认生效条件。',
      currentChoice: '签署时生效',
      alternatives: [
        {
          id: 'deposit',
          label: '付款后生效',
          businessEffect: '签署与生效分开。',
        },
      ],
      targetRefs: [{ storyId: story.id, stepId: step.id }],
    },
  ];
  const session = createModelSession({ document });
  const api = installDesktopApi();
  const gaps = ['rule.deposit: missing counterexample', '未配置内置硬化模型'];
  const harden = vi
    .spyOn(api.agent, 'hardenStory')
    .mockResolvedValue({ ok: false, reason: gaps[0]!, gaps });
  const { result, rerender } = renderHook(
    (revision) => useBackgroundHardening('/model', session, false, revision),
    { initialProps: 0, reactStrictMode: true },
  );
  const failure = () => result.current.failures.get(story.id);
  await waitFor(() =>
    expect(failure()).toMatchObject({
      job: { stepId: step.id },
      reason: gaps[0],
      gaps,
    }),
  );
  expect(harden).toHaveBeenCalledTimes(1);
  harden.mockResolvedValue({ ok: false, reason: 'missing payment' });
  rerender(1);
  await waitFor(() => expect(failure()?.reason).toBe('missing payment'));
  expect(harden).toHaveBeenCalledTimes(2);
});
