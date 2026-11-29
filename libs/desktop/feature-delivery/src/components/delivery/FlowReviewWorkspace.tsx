import { useMemo, useState } from 'react';
import type { LiveDeliveryPreview } from '@evidence-poc/desktop-contracts/delivery';
import { buildFlowReviewTree } from '../../model/buildFlowReviewTree';
import { filterFlowSpine, type FlowFilter } from '../../model/filterFlowSpine';
import { FlowSpineTree } from './FlowSpineTree';
import { RouteContractInspector } from './RouteContractInspector';
import { RouteEvidencePane } from './RouteEvidencePane';

export function FlowReviewWorkspace({
  analysis,
  selectedRouteId,
  onSelectRoute,
  stale,
  onFocusEntity,
}: {
  analysis: LiveDeliveryPreview;
  selectedRouteId: string | null;
  onSelectRoute: (id: string) => void;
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
  const result = useMemo(() => filterFlowSpine(tree, filter), [tree, filter]);
  const selectedId =
    selectedRouteId && result.matches.has(selectedRouteId)
      ? selectedRouteId
      : result.firstId;
  const selected = selectedId ? tree.byRouteId.get(selectedId) : undefined;
  const select = (id: string) => {
    if (!result.matches.has(id)) setFilter('all');
    onSelectRoute(id);
  };
  const { limitations } = analysis.preview;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
              onSelect={(id) => {
                if (tree.byRouteId.get(id)?.route.purpose === 'read')
                  setShowReads(true);
                select(id);
              }}
              onFocusEntity={onFocusEntity}
            />
            <RouteEvidencePane
              node={selected}
              stale={stale}
              comparable={analysis.diff !== null}
            />
          </>
        ) : (
          <div className="bg-white p-5 text-xs text-workbench-muted lg:col-span-2">
            {tree.byRouteId.size
              ? '选择其他筛选条件以审核接口。'
              : '模型生成接口后可在此审核契约。'}
          </div>
        )}
      </div>
    </div>
  );
}
