import { useMemo } from 'react';
import {
  alignStoryVariations,
  variationExamples,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  useStoryComparisonState,
  type StoryComparisonSource,
} from '../../state/useStoryComparison';
import { VariationComparisonView } from './VariationComparisonView';

export function StoryVariationComparison({
  source,
  flows,
  baseStoryId,
  variantStoryId,
  originStepRef,
  engineering,
  analysis,
  busy,
  onBack,
  onSelect,
  onVisit,
  onDraft,
}: {
  source: StoryComparisonSource;
  flows: readonly FlowScenarioTrace[];
  baseStoryId: string;
  variantStoryId?: string;
  originStepRef?: string;
  engineering: boolean;
  analysis?: LiveDeliveryPreview | null;
  busy: boolean;
  onBack: () => void;
  onSelect: (base: string, variant: string) => void;
  onVisit: (flowId: string, stepRef: string, variantId?: string) => boolean;
  onDraft: (intent: CanvasAiIntent) => void;
}) {
  const examples = useMemo(
    () => variationExamples(source.document, flows, baseStoryId),
    [source.document, flows, baseStoryId],
  );
  const variantId =
    examples.find(({ id }) => id === variantStoryId)?.id ?? examples[0]?.id;
  const comparison = useStoryComparisonState({
    ...source,
    flowId: baseStoryId,
    variantId,
  });
  const { before: base, after: variant } = comparison.data ?? {};
  const comparisonRows = useMemo(
    () => (base && variant ? alignStoryVariations(base, variant) : []),
    [base, variant],
  );
  const baseTitle =
    base?.storyTitle ??
    flows.find(({ flowId }) => flowId === baseStoryId)?.flowTitle ??
    baseStoryId;
  const variantTitle =
    variant?.storyTitle ?? examples.find(({ id }) => id === variantId)?.title;
  return (
    <VariationComparisonView
      baseTitle={baseTitle}
      variantTitle={variantTitle}
      examples={examples}
      variantId={variantId}
      rows={comparisonRows}
      loading={comparison.loading}
      error={
        comparison.error ??
        (comparison.data && (!base || !variant)
          ? '无法取得所选故事的投影。'
          : undefined)
      }
      onRetry={comparison.retry}
      busy={busy}
      engineering={engineering}
      originStepRef={originStepRef}
      onBack={onBack}
      onSelect={(id) => onSelect(baseStoryId, id)}
      routeLabel={(side, stepRef) => {
        const flowId = side === 'base' ? baseStoryId : variantId;
        const routeId = analysis?.storyFlows
          .find(({ storyId }) => storyId === flowId)
          ?.steps.find(({ ref }) => ref === stepRef)?.routeId;
        const route = analysis?.candidateRoutes.find(
          ({ id }) => id === routeId,
        );
        return route && `${route.method} ${route.path}`;
      }}
      onVisit={(side, stepRef) => {
        const flowId = side === 'base' ? baseStoryId : variantId;
        return !!flowId && onVisit(flowId, stepRef, variantId);
      }}
      onDraft={(task, variationKind) => {
        const storyId =
          source.document.journeys.find(({ id }) => id === baseStoryId)
            ?.rootStoryId ?? baseStoryId;
        onDraft({
          focus: {
            kind: 'canvas',
            ...(variationKind &&
              variantId && {
                reviewRequest: {
                  kind: 'variation',
                  storyId,
                  variationKind,
                  comparisonFlowId: variantId,
                },
              }),
          },
          prompt: [
            task,
            `主例：${baseTitle}（${baseStoryId}）${originStepRef ? ` · 来源步骤 ${originStepRef}` : ''}。`,
            variantId && `对照例：${variantTitle}（${variantId}）。`,
            '请先核对实际输入、变化点和共享履约，保留两例各自的履约事实。',
          ]
            .filter(Boolean)
            .join('\n'),
          sketch: false,
        });
      }}
    />
  );
}
