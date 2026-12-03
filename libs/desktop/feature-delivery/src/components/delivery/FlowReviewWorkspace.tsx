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
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence-poc/desktop-ui-kit';
import {
  buildFlowReviewTree,
  type FlowReviewTree,
} from '../../model/buildFlowReviewTree';
import {
  filterFlowSpine,
  flowFilters,
  type FlowFilter,
} from '../../model/filterFlowSpine';
import { FlowSpineTree } from './FlowSpineTree';
import { RouteContractInspector } from './RouteContractInspector';
import { RouteEvidencePane } from './RouteEvidencePane';

function revealsAttachedReads(tree: FlowReviewTree, id: string) {
  const resource = tree.domainNodeByRouteId.get(id);
  return (
    tree.byRouteId.get(id)?.route.method === 'GET' &&
    resource?.primaryRoute.route.method !== 'GET'
  );
}

export function FlowReviewWorkspace({
  analysis,
  activeStoryId,
  onSelectStory,
  selectedRouteId,
  selectedStepRef,
  focusSelectedRoute = false,
  onSelectRoute,
  stale,
  onFocusEntity,
}: {
  analysis: LiveDeliveryPreview;
  activeStoryId: string | null;
  onSelectStory: (id: string | null) => void;
  selectedRouteId: string | null;
  selectedStepRef: string | undefined;
  focusSelectedRoute?: boolean | undefined;
  onSelectRoute: (id: string | null, stepRef?: string, focus?: boolean) => void;
  stale: boolean;
  onFocusEntity?: ((ref: string) => void) | undefined;
}) {
  const [filter, setFilter] = useState<FlowFilter>('all');
  const tree = useMemo(() => buildFlowReviewTree(analysis), [analysis]);
  const [showReads, setShowReads] = useState(
    () =>
      selectedRouteId !== null && revealsAttachedReads(tree, selectedRouteId),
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
  const select = (id: string, focus = false) => {
    if (result.story && !result.story.steps.some((s) => s.routeId === id))
      onSelectStory(null);
    if (!result.matches.has(id)) setFilter('all');
    if (revealsAttachedReads(tree, id)) setShowReads(true);
    onSelectRoute(id, undefined, focus);
  };
  const { limitations } = analysis.preview;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex max-h-[20%] shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 overflow-y-auto border-b border-border bg-surface px-4 py-2">
        <div
          role="group"
          aria-label="审核业务流"
          className="flex min-w-0 flex-wrap items-center gap-1.5"
        >
          <Button
            size="xs"
            aria-pressed={!result.story}
            variant={result.story ? 'outline' : 'default'}
            onClick={() => selectStory(null)}
          >
            返回候选清单
          </Button>
          {tree.storyFlows.map((flow) => {
            const parent =
              flow.forkedFrom && tree.byStoryId.get(flow.forkedFrom.storyId);
            const active = flow.storyId === result.story?.storyId;
            return (
              <Button
                key={flow.storyId}
                size="xs"
                className="max-w-full rounded-full aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:font-semibold"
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
        <ToggleGroup
          type="single"
          aria-label={result.story ? '筛选故事步骤' : '筛选接口'}
          value={filter}
          onValueChange={(value) => {
            if (value) setFilter(value as FlowFilter);
          }}
          className="flex-wrap"
        >
          {(Object.keys(flowFilters) as FlowFilter[])
            .filter(
              (key) =>
                !result.story || (key !== 'domain' && key !== 'contract'),
            )
            .map((key) => (
              <ToggleGroupItem key={key} value={key}>
                {flowFilters[key]}
              </ToggleGroupItem>
            ))}
        </ToggleGroup>
      </div>
      {limitations.length ? (
        <details className="max-h-[30%] shrink-0 overflow-auto border-b border-border bg-warning-subtle px-4 py-1.5 text-xs text-warning">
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
      <div className="grid min-h-0 flex-1 content-start gap-px overflow-y-auto bg-border lg:grid-cols-[minmax(0,min(27%,20.75rem))_minmax(0,1fr)_minmax(0,min(28%,21.25rem))] lg:grid-rows-[minmax(0,1fr)] lg:content-stretch">
        <FlowSpineTree
          tree={tree}
          filter={filter}
          result={result}
          selectedId={selectedId}
          focusSelectedRoute={
            focusSelectedRoute && selectedRouteId === selectedId
          }
          selectedStep={selectedStep}
          onSelectStep={selectStep}
          showReads={showReads}
          showAttachedReads={
            showReads ||
            filter === 'branches' ||
            filter === 'changes' ||
            filter === 'blocks'
          }
          onSelect={select}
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
              onSelect={(id) => select(id, true)}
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
          <div className="bg-surface p-5 text-xs text-muted-foreground lg:col-span-2">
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
