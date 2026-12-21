import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  flowReviewPreview,
  forbiddenRoleDefense,
  reviewAcceptanceStep,
  reviewNegativeAcceptanceFlow,
} from '@evidence/desktop-testing/liveDelivery';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';

export function repeatedStoryDelivery(
  alteration: 'none' | 'source' | 'author' | 'duplicate',
) {
  const document = createDesktopStoryFixture();
  const story = document.stories[0]!;
  const [sign, request] = story.steps;
  story.id = 'late';
  story.title = '重复交付请求';
  story.steps = [
    { ...sign!, id: 'sign' },
    { ...request!, id: '1', basedOn: ['late#sign'], activity: '首次发起' },
    {
      ...request!,
      id: '3',
      sequence: 3,
      basedOn: ['late#sign'],
      activity: '再次发起',
    },
  ];
  const binding = flowReviewPreview();
  const template = binding.storyFlows[0]!;
  const refund = binding.storyFlows[1]!.steps[3]!;
  const steps = story.steps.map((step) => ({
    ...refund,
    ref: `late#${step.id}`,
    stepId: step.id,
    sequence: step.sequence,
    workObjectRef: step.workObjectRef,
    routeId: step.id === 'sign' ? null : 'refund',
  }));
  const positive: LiveDeliveryPreview = {
    ...binding,
    reviewRoutes: binding.reviewRoutes.map((route) =>
      route.id === 'refund'
        ? { ...route, entityRef: request!.workObjectRef }
        : route,
    ),
    candidateRoutes: binding.candidateRoutes.map((route) =>
      route.id === 'refund'
        ? { ...route, entityRef: request!.workObjectRef }
        : route,
    ),
    storyFlows: [
      {
        ...template,
        title: story.title,
        storyId: story.id,
        rootStoryId: story.id,
        steps,
      },
    ],
  };
  const item = {
    ...forbiddenRoleDefense,
    title: '禁止其他角色发起',
    occurrence: {
      ...forbiddenRoleDefense.occurrence,
      routeId: 'refund',
      path: '/refund',
    },
    sourceOccurrence: {
      flowId: 'late',
      occurrenceId: 'late#3',
      routeId: 'refund',
      path: '/refund',
      method: 'POST' as const,
    },
    derivation: {
      ...forbiddenRoleDefense.derivation,
      sourceFlowId: 'late',
      sourceStepRef: 'late#3',
    },
  };
  const sourceFlow = {
    id: story.id,
    steps: [1, 3].map((id) =>
      reviewAcceptanceStep(positive, story.id, `late#${id}`, 'refund', 202),
    ),
  };
  const execution = reviewNegativeAcceptanceFlow(
    { ...positive, acceptanceFlows: [sourceFlow] },
    item,
  );
  const negative = execution.steps[0]!;
  const analysis: LiveDeliveryPreview = {
    ...positive,
    storyFlows:
      alteration === 'duplicate'
        ? [
            {
              ...positive.storyFlows[0]!,
              steps: [...steps, { ...steps[2]!, sequence: 4 }],
            },
          ]
        : positive.storyFlows,
    acceptanceCompilation: 'compiled',
    acceptanceFlows: [
      sourceFlow,
      alteration === 'author'
        ? {
            ...execution,
            steps: [
              {
                ...negative,
                provenance: { ...negative.provenance, stepRef: '1' },
              },
            ],
          }
        : execution,
    ],
    preview: {
      ...positive.preview,
      negativeDefenses: {
        refund: [
          alteration === 'source'
            ? {
                ...item,
                sourceOccurrence: {
                  ...item.sourceOccurrence,
                  occurrenceId: 'late#1',
                },
              }
            : item,
        ],
      },
    },
  };
  return { document, analysis };
}
