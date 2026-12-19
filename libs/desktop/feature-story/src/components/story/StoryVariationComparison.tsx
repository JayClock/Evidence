import { useMemo } from 'react';
import {
  alignStoryVariations,
  variationExamples,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import {
  useStoryComparison,
  type StoryComparisonSource,
} from '../../state/useStoryComparison';
import { VariationComparisonView } from './VariationComparisonView';

export function StoryVariationComparison({
  source,
  flows,
  baseStoryId,
  variantStoryId,
  modelActionsBlocked,
  onBack,
  onSelect,
  dispatchIntent,
}: {
  source: StoryComparisonSource;
  flows: readonly FlowScenarioTrace[];
  baseStoryId: string;
  variantStoryId?: string;
  modelActionsBlocked: boolean;
  onBack: () => void;
  onSelect: (base: string, variant: string) => void;
  dispatchIntent?: (intent: CanvasAiIntent) => Promise<boolean>;
}) {
  const examples = useMemo(
    () => variationExamples(source.document, flows, baseStoryId),
    [source.document, flows, baseStoryId],
  );
  const variantId =
    examples.find(({ id }) => id === variantStoryId)?.id ?? examples[0]?.id;
  const { before: base, after: variant } =
    useStoryComparison({ ...source, flowId: baseStoryId, variantId }) ?? {};
  const comparisonRows = useMemo(
    () =>
      base && variant
        ? alignStoryVariations(base, variant, source.document)
        : [],
    [base, variant, source.document],
  );
  if (!base) return null;
  return (
    <VariationComparisonView
      key={`${baseStoryId}:${variantId ?? ''}`}
      baseTitle={base.storyTitle}
      examples={examples}
      variantId={variantId}
      rows={comparisonRows}
      busy={modelActionsBlocked}
      onBack={onBack}
      onSelect={(id) => onSelect(baseStoryId, id)}
      onDecide={
        !dispatchIntent
          ? undefined
          : (variationKind) => {
              const storyId =
                source.document.journeys.find(({ id }) => id === baseStoryId)
                  ?.rootStoryId ?? baseStoryId;
              return dispatchIntent({
                focus: {
                  kind: 'canvas',
                  reviewRequest: {
                    kind: 'variation',
                    storyId,
                    variationKind,
                    comparisonFlowId: variantId,
                  },
                },
                prompt:
                  variationKind === 'pre_contract'
                    ? '请按已选例子抽离签约前渠道，保留共用签约和履约。'
                    : '请按已选例子建立可替换履约方式，以确认凭据角色反转依赖。',
                sketch: false,
              });
            }
      }
    />
  );
}
