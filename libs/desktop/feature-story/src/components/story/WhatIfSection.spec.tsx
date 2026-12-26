import { fireEvent, render, screen } from '@testing-library/react';
import {
  createDesktopStoryFixture,
  storyFlow,
} from '@evidence/desktop-testing/story';
import { projectStoryFacts } from '@evidence/model-core';
import type {
  WhatIfTrigger,
  WhatIfTriggerEvaluation,
} from '@evidence/fulfillment';
import { expect, it, vi } from 'vitest';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { WhatIfSection } from './WhatIfSection';

const trigger: WhatIfTrigger = {
  id: 'late',
  category: 'late_confirmation',
  mode: 'structural',
  label: '确认超时',
  triggerSummary: '到期未收到确认',
  expectedItems: [
    { id: 'confirmation', kind: 'confirmation', label: '交付确认' },
  ],
  hypothesis: {},
};
const evaluation: WhatIfTriggerEvaluation = {
  trigger,
  breached: false,
  ruleOutcomes: [],
  unevaluatedRules: [
    { ruleId: 'deadline', label: '期限约定', reason: '缺少确认时点' },
  ],
};

it('switches request instances, hides hypotheses until ready, and distinguishes unknown verdicts from failures', () => {
  const flow = storyFlow();
  const request = flow.steps[1]!;
  const other = {
    ...request,
    ref: 'other#request',
    sequence: 4,
    instanceLabel: '第二幕',
  };
  const projected = projectStoryFacts(flow, createDesktopStoryFixture())
    .scenes[1]!;
  const otherScene = {
    ...projected,
    stepIndex: other.sequence,
    activity: {
      ...projected.activity,
      actor: { ...projected.activity.actor, instanceName: '青禾工作室' },
    },
  };
  const selectRequest = vi.fn();
  const selectTrigger = vi.fn();
  const resetSceneTrial = vi.fn();
  const playback = {
    step: request,
    isWhatIfRequest: true,
    whatIfRequests: [request, other],
    scenes: [otherScene],
    activeEvaluation: evaluation,
    blockedScenes: new Map(),
    modeledOutcomes: [],
    selectWhatIfTrigger: selectTrigger,
    resetSceneTrial,
  } as unknown as StoryPlaybackController;
  const props = {
    availableForks: [],
    aiConfigured: false,
    onSelectRequest: selectRequest,
  };
  const view = render(
    <WhatIfSection
      {...props}
      playback={playback}
      capability={{ status: 'eligible', triggers: [trigger] }}
    />,
  );
  expect(
    screen.getByText('期限约定 · 未执行判定 · 缺少确认时点'),
  ).toBeVisible();
  expect(screen.queryByText('本流程后续步骤不受影响')).toBeNull();
  fireEvent.click(
    screen.getByRole('button', {
      name: /第二幕.*青禾工作室（供应方）.*交付请求/,
    }),
  );
  expect(selectRequest).toHaveBeenCalledExactlyOnceWith(other);
  expect(selectTrigger).not.toHaveBeenCalled();
  view.rerender(
    <WhatIfSection
      {...props}
      engineering
      playback={playback}
      capability={{ status: 'eligible', triggers: [trigger] }}
    />,
  );
  expect(
    screen.getByRole('button', { name: /第二幕 · 供应方 · .*交付请求/ }),
  ).toBeVisible();
  view.rerender(
    <WhatIfSection
      {...props}
      playback={{ ...playback, step: other, activeEvaluation: undefined }}
    />,
  );
  expect(screen.getByText('正在加载本步推演…')).toBeVisible();
  expect(screen.queryByRole('button', { name: '确认超时' })).toBeNull();
  view.rerender(
    <WhatIfSection
      {...props}
      playback={{
        ...playback,
        activeEvaluation: undefined,
        selectedWhatIfTrigger: trigger.id,
        evaluationError: '规则计算失败',
      }}
      capability={{ status: 'eligible', triggers: [trigger] }}
    />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    '当前示例无法计算全部判定规则',
  );
  fireEvent.click(screen.getByRole('button', { name: '重新推演' }));
  expect(selectTrigger).toHaveBeenCalledExactlyOnceWith(trigger);
});
