import { expect, it } from 'vitest';
import type { StoryReadinessReport } from '@evidence/acceptance-compiler';
import type { FlowPrefixProgress } from '@evidence/model-core';
import { flowReviewPreview } from '@evidence/desktop-testing/liveDelivery';
import { activeChainStepOf } from './activeChainStep';
import { chainPlanOf, navigatorFlowProgress } from './chainPlan';

const flowId = 'purchase';
const report: StoryReadinessReport = {
  storyId: flowId,
  compiledPrefixLength: 1,
  totalSteps: 3,
  fullyReady: false,
  frontierStepSequence: 2,
  frontierCategory: 'example',
  modelingReadyPrefixLength: 3,
  steps: [],
};
const local: FlowPrefixProgress = {
  compiledCount: 0,
  totalCount: 3,
  frontierStepSequence: 1,
  frontierCategory: 'modeling',
  modelingReadyPrefixLength: 0,
  rehearsalRange: { fromStep: 1, toStep: 2 },
};

it('keeps local navigation progress while the preview is stale', () => {
  const flows = [{ flowId, prefixProgress: local }];
  expect(navigatorFlowProgress(flows, [report], true).get(flowId)).toBe(local);
  expect(navigatorFlowProgress(flows, [report], false).get(flowId)).toEqual({
    compiledCount: 1,
    totalCount: 3,
    frontierStepSequence: 2,
    frontierCategory: 'example',
    modelingReadyPrefixLength: 3,
  });
});

it('uses the local frontier as a fallback and keeps rehearsal range with compiled progress', () => {
  const input = {
    flowId,
    stale: false,
    projection: { flowId, gapSlots: [], prefixProgress: local },
  };
  const preview = flowReviewPreview();
  expect(
    activeChainStepOf({
      ...input,
      analysis: {
        ...preview,
        storyReadiness: [{ ...report, compiledPrefixLength: 0 }],
      },
    }).progress,
  ).toBe(local);
  expect(
    activeChainStepOf({
      ...input,
      analysis: { ...preview, storyReadiness: [report] },
    }).progress,
  ).toEqual({
    compiledCount: 1,
    totalCount: 3,
    frontierStepSequence: 2,
    frontierCategory: 'example',
    modelingReadyPrefixLength: 3,
    rehearsalRange: local.rehearsalRange,
  });
});

it('allows a legacy preview to start a bound flow and requires a prefix when reports exist', () => {
  const { storyReadiness: _, ...legacy } = flowReviewPreview();
  const input = {
    rootPath: '/model',
    revision: 1,
    story: { flowId, steps: [] },
    sequence: null,
  };
  expect(chainPlanOf({ ...input, analysis: legacy }).request).toEqual({
    rootPath: '/model',
    revision: 1,
    flowId,
  });
  expect(
    chainPlanOf({ ...input, analysis: { ...legacy, storyReadiness: [] } })
      .request,
  ).toBeUndefined();
  expect(
    chainPlanOf({ ...input, analysis: { ...legacy, storyReadiness: [report] } })
      .request,
  ).toBeDefined();
});

it('rejects an old preview even when it contains a runnable flow', () => {
  expect(
    chainPlanOf({
      analysis: flowReviewPreview(),
      rootPath: '/model',
      revision: 2,
      story: { flowId, steps: [] },
      sequence: null,
    }).request,
  ).toBeUndefined();
});
