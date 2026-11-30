import { useMemo, useState } from 'react';
import type {
  DeliveryStoryStepBinding,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  Button,
  FlowDot,
  FLOW_KIND_SHORT_LABELS,
  FLOW_KIND_TO_ROLE,
} from '@evidence-poc/desktop-ui-kit';
import { buildFlowReviewTree } from '../../model/buildFlowReviewTree';
import { filterFlowSpine, type FlowFilter } from '../../model/filterFlowSpine';
import { FlowSpineTree } from './FlowSpineTree';
import { RouteContractInspector } from './RouteContractInspector';
import { RouteEvidencePane } from './RouteEvidencePane';

export function FlowReviewWorkspace({
  analysis,
  activeStoryId,
  onSelectStory,
  selectedRouteId,
  selectedStepRef,
  onSelectRoute,
  stale,
  onFocusEntity,
}: {
  analysis: LiveDeliveryPreview;
  activeStoryId: string | null;
  onSelectStory: (id: string | null) => void;
  selectedRouteId: string | null;
  selectedStepRef: string | undefined;
  onSelectRoute: (id: string | null, stepRef?: string) => void;
  stale: boolean;
  onFocusEntity?: ((ref: string) => void) | undefined;
}) {
  const [filter, setFilter] = useState<FlowFilter>('all');
  const tree = useMemo(() => buildFlowReviewTree(analysis), [analysis]);
  const [showReads, setShowReads] = useState(
    () =>
      selectedRouteId !== null &&
      tree.byRouteId.get(selectedRouteId)?.route.purpose === 'read',
  );
  const result = useMemo(
    () => filterFlowSpine(tree, filter, activeStoryId),
    [tree, filter, activeStoryId],
  );
  const selectedStep =
    result.steps.find(
      (s) => s.ref === selectedStepRef && s.routeId === selectedRouteId,
    ) ??
    (selectedRouteId === null
      ? undefined
      : result.steps.find((s) => s.routeId === selectedRouteId)) ??
    result.steps[0];
  const selectedId = result.story
    ? (selectedStep?.routeId ?? undefined)
    : selectedRouteId && result.matches.has(selectedRouteId)
      ? selectedRouteId
      : result.firstId;
  const selected = selectedId ? tree.byRouteId.get(selectedId) : undefined;
  const selectStep = (step: DeliveryStoryStepBinding) => {
    onSelectRoute(step.routeId, step.ref);
  };
  const selectStory = (id: string | null, step?: DeliveryStoryStepBinding) => {
    setFilter('all');
    onSelectStory(id);
    onSelectRoute(step?.routeId ?? null, step?.ref);
  };
  const select = (id: string) => {
    if (result.story && !result.story.steps.some((s) => s.routeId === id))
      onSelectStory(null);
    if (!result.matches.has(id)) setFilter('all');
    if (tree.byRouteId.get(id)?.route.purpose === 'read') setShowReads(true);
    onSelectRoute(id);
  };
  const { limitations } = analysis.preview;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {tree.storyFlows.length > 0 && (
        <div
          role="group"
          aria-label="审核业务流"
          className="flex max-h-[20%] shrink-0 flex-wrap items-center gap-1.5 overflow-y-auto border-b border-workbench-border bg-white px-4 py-2"
        >
          <Button
            size="xs"
            aria-pressed={!result.story}
            variant={result.story ? 'outline' : 'default'}
            onClick={() => selectStory(null)}
          >
            全量合同路由
          </Button>
          {tree.storyFlows.map((flow) => {
            const parent =
              flow.forkedFrom && tree.byStoryId.get(flow.forkedFrom.storyId);
            const active = flow.storyId === result.story?.storyId;
            return (
              <Button
                key={flow.storyId}
                size="xs"
                className="max-w-full rounded-full aria-pressed:border-evidence-accent aria-pressed:bg-evidence-active aria-pressed:font-semibold"
                variant="outline"
                aria-pressed={active}
                title={[
                  FLOW_KIND_SHORT_LABELS[flow.kind],
                  parent &&
                    `自「${parent.title}」${flow.forkSequence === undefined ? '' : ` #${flow.forkSequence}`} 分叉`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onClick={() => selectStory(flow.storyId)}
              >
                {parent && <span aria-hidden="true">↳</span>}
                <FlowDot role={FLOW_KIND_TO_ROLE[flow.kind]} />
                <span className="truncate">{flow.title}</span>
              </Button>
            );
          })}
        </div>
      )}
      {limitations.length ? (
        <details className="max-h-[30%] shrink-0 overflow-auto border-b border-workbench-border bg-amber-50 px-4 py-1.5 text-xs text-amber-950">
          <summary className="cursor-pointer font-semibold">
            尚未闭环的能力（{limitations.length}）
          </summary>
          <ul className="mt-1 list-disc ps-4">
            {limitations.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      ) : null}
      <div className="grid min-h-0 flex-1 content-start gap-px overflow-y-auto bg-workbench-border lg:grid-cols-[minmax(0,min(26%,20rem))_minmax(0,1fr)_minmax(0,min(28%,23rem))] lg:grid-rows-[minmax(0,1fr)] lg:content-stretch">
        <FlowSpineTree
          tree={tree}
          filter={filter}
          result={result}
          selectedId={selectedId}
          selectedStep={selectedStep}
          onSelectStep={selectStep}
          showReads={showReads}
          onSelect={select}
          onFilter={setFilter}
          onShowReads={setShowReads}
        />
        {selected ? (
          <>
            <RouteContractInspector
              key={selected.route.id}
              node={selected}
              tree={tree}
              stale={stale}
              step={selectedStep}
              onSelect={select}
              onSelectStory={(id, role) =>
                selectStory(
                  id,
                  tree.byStoryId
                    .get(id)
                    ?.steps.find(
                      (s) => s.routeId === selectedId && s.role === role,
                    ),
                )
              }
              onFocusEntity={onFocusEntity}
            />
            <RouteEvidencePane
              node={selected}
              activeStoryId={result.story?.storyId ?? null}
              activeStepId={selectedStep?.ref ?? null}
              stale={stale}
              comparable={analysis.diff !== null}
            />
          </>
        ) : (
          <div className="bg-white p-5 text-xs text-workbench-muted lg:col-span-2">
            {selectedStep
              ? (selectedStep.bindingError ?? '该步骤尚未绑定路由。')
              : tree.byRouteId.size
                ? '选择其他筛选条件以审核接口。'
                : '模型生成接口后可在此审核契约。'}
          </div>
        )}
      </div>
    </div>
  );
}
