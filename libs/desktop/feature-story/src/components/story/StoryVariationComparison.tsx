import { useMemo } from 'react';
import {
  alignStoryVariations,
  variationExamples,
  type FlowScenarioTrace,
} from '@evidence/model-core';
import type { CanvasAiIntent } from '@evidence/desktop-contracts/canvas';
import type { Comparison } from '@evidence/desktop-contracts/story';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import {
  projectVariationComparison,
  type VariationComparisonRestoreState,
  type VariationComparisonVisitTarget,
} from '../../model/variationComparison';
import {
  useStoryComparisonState,
  type StoryComparisonSource,
} from '../../state/useStoryComparison';
import { VariationComparisonView } from './VariationComparisonView';

export type { VariationComparisonRestoreState, VariationComparisonVisitTarget };

// Keep the last glossary source per document so the return frame stays serializable.
const glossaryComparisons = new WeakMap<
  StoryComparisonSource['document'],
  {
    rootPath: string;
    revision: number;
    baseStoryId: string;
    variantId: string;
    compare: StoryComparisonSource['compare'];
    data: Comparison;
  }
>();

export function StoryVariationComparison({
  source,
  flows,
  baseStoryId,
  variantStoryId,
  originStepRef,
  engineering,
  analysis,
  busy,
  restoreState,
  onBack,
  onSelect,
  onVisit,
  onViewConcept,
  onDraft,
}: {
  source: StoryComparisonSource;
  flows: readonly FlowScenarioTrace[];
  baseStoryId: string;
  variantStoryId?: string;
  originStepRef?: string;
  engineering: boolean;
  analysis?: Pick<
    LiveDeliveryPreview,
    'revision' | 'storyFlows' | 'candidateRoutes'
  > | null;
  busy: boolean;
  restoreState?: VariationComparisonRestoreState;
  onBack: () => void;
  onSelect: (base: string, variant: string) => void;
  onVisit: (target: VariationComparisonVisitTarget) => boolean;
  onViewConcept?: React.ComponentProps<
    typeof VariationComparisonView
  >['onViewConcept'];
  onDraft: (intent: CanvasAiIntent) => void;
}) {
  const examples = useMemo(
    () => variationExamples(source.document, flows, baseStoryId),
    [source.document, flows, baseStoryId],
  );
  const restored =
    restoreState?.baseStoryId === baseStoryId ? restoreState : undefined;
  const selectedId = variantStoryId ?? restored?.variantStoryId;
  const variantId =
    selectedId === undefined
      ? examples[0]?.id
      : examples.find(({ id }) => id === selectedId)?.id;
  const baseFlow = flows.find(({ flowId }) => flowId === baseStoryId);
  const variantFlow = flows.find(({ flowId }) => flowId === variantId);
  const invalidCandidate = selectedId !== undefined && !variantId;
  const cached =
    restored?.selected.action === 'glossary'
      ? glossaryComparisons.get(source.document)
      : undefined;
  const comparison = useStoryComparisonState({
    ...source,
    flowId: baseStoryId,
    variantId,
    restoredComparison:
      cached?.baseStoryId === baseStoryId &&
      cached.variantId === variantId &&
      cached.rootPath === source.rootPath &&
      cached.revision === source.revision &&
      cached.compare === source.compare
        ? cached.data
        : undefined,
  });
  const base =
    comparison.data?.before?.flowId === baseStoryId
      ? comparison.data.before
      : undefined;
  const variant =
    variantId && comparison.data?.after?.flowId === variantId
      ? comparison.data.after
      : undefined;
  const currentAnalysis =
    analysis?.revision === source.revision ? analysis : undefined;
  const rows = useMemo(() => {
    if (!base || !variant || !baseFlow || !variantFlow) return [];
    const routes = new Map<
      string,
      LiveDeliveryPreview['candidateRoutes'][number] | null
    >();
    for (const route of currentAnalysis?.candidateRoutes ?? [])
      routes.set(route.id, routes.has(route.id) ? null : route);
    const bindings = (currentAnalysis?.storyFlows ?? [])
      .filter(
        ({ storyId }) =>
          storyId === baseFlow.flowId || storyId === variantFlow.flowId,
      )
      .flatMap(({ storyId, steps }) =>
        steps.flatMap(({ ref, routeId, bindingError }) => {
          const route =
            routeId && !bindingError ? routes.get(routeId) : undefined;
          return route
            ? [
                {
                  flowId: storyId,
                  stepRef: ref,
                  route: {
                    id: route.id,
                    method: route.method,
                    path: route.path,
                    operationId: route.operationId,
                  },
                },
              ]
            : [];
        }),
      );
    return projectVariationComparison({
      rows: alignStoryVariations(base, variant),
      baseFlow,
      variantFlow,
      document: source.document,
      bindings,
    });
  }, [base, variant, baseFlow, variantFlow, source.document, currentAnalysis]);
  const baseTitle = base?.storyTitle ?? baseFlow?.flowTitle ?? baseStoryId;
  const variantTitle =
    variant?.storyTitle ?? examples.find(({ id }) => id === variantId)?.title;
  const error =
    comparison.error ??
    (comparison.data && (!base || !variant)
      ? '无法取得所选故事的投影。'
      : undefined);

  return (
    <VariationComparisonView
      key={JSON.stringify([source.rootPath, baseStoryId])}
      baseStoryId={baseStoryId}
      baseTitle={baseTitle}
      variantTitle={variantTitle}
      examples={examples}
      variantId={variantId}
      invalidCandidate={invalidCandidate}
      rows={rows}
      loading={comparison.loading}
      error={error}
      onRetry={comparison.retry}
      busy={busy}
      engineering={engineering}
      restoreState={
        restored?.variantStoryId === selectedId ? restored : undefined
      }
      originStepRef={originStepRef}
      onBack={onBack}
      onSelect={(id) => onSelect(baseStoryId, id)}
      onVisit={onVisit}
      onViewConcept={
        onViewConcept &&
        ((entityId, attribute, location, state) => {
          if (comparison.data && variantId) {
            glossaryComparisons.set(source.document, {
              rootPath: source.rootPath,
              revision: source.revision,
              baseStoryId,
              variantId,
              compare: source.compare,
              data: comparison.data,
            });
          }
          onViewConcept(entityId, attribute, location, state);
        })
      }
      onDraft={(task, variationKind) => {
        if (
          busy ||
          (variationKind &&
            (!variantId || !base || !variant || comparison.loading || error))
        )
          return;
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
            variationKind &&
              variantId &&
              `对照例：${variantTitle}（${variantId}）。`,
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
