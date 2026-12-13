import { useState, type ReactNode } from 'react';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  cn,
} from '@evidence/desktop-ui-kit';
import type {
  AcceptanceSyncStatus,
  DeliverySyncStatus,
} from '@evidence/desktop-contracts/delivery';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import { DeliveryCopyButton } from './DeliveryCopyButton';
import { DeliveryStatusBar } from './DeliveryStatusBar';
import { ApiCandidateChecklist } from './ApiCandidateChecklist';
import { FlowReviewWorkspace } from './FlowReviewWorkspace';
import { ContextBoundaryView } from './ContextBoundaryView';
import {
  DeliveryFrontierPane,
  type DeliveryFrontierTarget,
} from './DeliveryFrontierPane';
import { IncrementalDiffPanel } from './IncrementalDiffPanel';
import { DeliveryAcceptancePreview } from './DeliveryAcceptancePreview';

const views = {
  openapi: 'OpenAPI 3.1 增量契约',
  bruno: 'Bruno 黑盒验收流',
  candidates: 'API 候选清单',
  contexts: '上下文边界',
} as const;
type DeliveryView = keyof typeof views;

export interface DeliveryHubProps {
  hub: DeliveryHubController;
  initialStoryId?: string | null;
  initialView?: DeliveryView;
  pendingPersistence: boolean;
  externalChange: boolean;
  sync?: DeliverySyncStatus | null;
  acceptance?: AcceptanceSyncStatus | null;
  renderScenarioAction?: (storyId: string | null) => ReactNode;
  onFocusEntity?: (entityRef: string, lens?: 'engineering') => void;
  onDebugFlow?: (storyId: string, entityRef: string, sequence?: number) => void;
  onJumpToAssumption?: (target: DeliveryFrontierTarget) => void;
}

export const DeliveryHub = ({
  hub,
  initialStoryId,
  initialView = 'openapi',
  pendingPersistence,
  externalChange,
  sync,
  acceptance,
  renderScenarioAction,
  onFocusEntity,
  onDebugFlow,
  onJumpToAssumption,
}: DeliveryHubProps) => {
  const [view, setView] = useState<DeliveryView>(initialView);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(
    initialStoryId ?? null,
  );
  const [initialNegativeId, setInitialNegativeId] = useState<string>();
  const [selection, setSelection] = useState<{
    routeId: string | null;
    stepRef?: string;
    focus?: boolean;
  }>({ routeId: null });
  const { analysis } = hub;
  const current = analysis !== null && !hub.loading && !hub.stale && !hub.error;
  const [showContract, setShowContract] = useState(false);
  const status = hub.error
    ? analysis
      ? '保存失败'
      : '投影失败'
    : !current
      ? '正在投影当前模型…'
      : externalChange
        ? '检测到磁盘变更 · 仍基于编辑会话'
        : pendingPersistence
          ? '画布预览 · 模型尚未写入磁盘'
          : '当前模型预览';
  return (
    <section
      aria-label="交付中枢"
      className="grid min-h-0 min-w-0 flex-1 grid-cols-[minmax(0,60fr)_minmax(0,40fr)]"
    >
      <div className="@container/delivery-main flex min-h-0 min-w-0 flex-col">
        <Tabs
          value={view}
          onValueChange={(key) => {
            setSelection((current) =>
              current.focus ? { ...current, focus: false } : current,
            );
            setView(key as DeliveryView);
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          <header className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3 py-2">
            <TabsList aria-label="交付视图" className="h-auto flex-wrap gap-1">
              {(Object.keys(views) as DeliveryView[]).map((key) => (
                <TabsTrigger key={key} value={key}>
                  {views[key]}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex flex-wrap items-center gap-2">
              <span
                role="status"
                className={cn(
                  'rounded-full border px-2 py-1 text-[11px]',
                  current && !externalChange
                    ? 'border-border bg-background text-muted-foreground'
                    : 'border-warning-border bg-warning-subtle text-warning',
                )}
              >
                {status}
              </span>
              {renderScenarioAction?.(activeStoryId ?? initialStoryId ?? null)}
              <DeliveryCopyButton
                label="复制 OpenAPI"
                success="已复制 OpenAPI"
                getText={
                  current
                    ? () => JSON.stringify(analysis.openapi, null, 2)
                    : undefined
                }
              />
            </div>
          </header>
          <DeliveryStatusBar
            analysis={analysis}
            stale={!current}
            sync={sync}
            acceptance={acceptance}
            onFocusEntity={onFocusEntity}
            onShowDiff={() => setView('openapi')}
          />
          {hub.error ? (
            <p
              role="alert"
              className="bg-destructive-subtle px-4 py-2 text-xs whitespace-pre-wrap text-destructive"
            >
              {hub.error}
            </p>
          ) : null}
          {hub.stale && analysis ? (
            <p className="bg-warning-subtle px-4 py-1 text-xs text-warning">
              当前显示上一次投影，暂不可复制或定位画布。
            </p>
          ) : null}
          {!analysis && !hub.error && (
            <p className="p-4 text-xs text-muted-foreground">
              正在生成接口预览…
            </p>
          )}
          <TabsContent value="openapi" className="flex min-h-0 flex-1 flex-col">
            {analysis && (
              <>
                <details
                  className="mx-3 mt-2 max-h-[45%] shrink-0 overflow-auto rounded-md border border-border bg-surface p-2 text-xs"
                  onToggle={(event) =>
                    setShowContract(event.currentTarget.open)
                  }
                >
                  <summary className="cursor-pointer font-medium">
                    完整 OpenAPI 契约
                  </summary>
                  {showContract && (
                    <pre tabIndex={0} className="mt-2 overflow-auto text-xs">
                      <code>{JSON.stringify(analysis.openapi, null, 2)}</code>
                    </pre>
                  )}
                </details>
                <IncrementalDiffPanel
                  analysis={analysis}
                  stale={!current}
                  onFocusEntity={onFocusEntity}
                  heading={
                    <div>
                      <h2 className="font-semibold">会话增量变更</h2>
                      <p className="text-muted-foreground">
                        优先与已发布契约比较；首次发布前使用会话基线。
                      </p>
                    </div>
                  }
                />
              </>
            )}
          </TabsContent>
          <TabsContent
            value="contexts"
            className="flex min-h-0 flex-1 flex-col"
          >
            {analysis && (
              <ContextBoundaryView
                analysis={analysis}
                onSelectRoute={(id) => {
                  setActiveStoryId(null);
                  setSelection({ routeId: id, focus: true });
                  setView('candidates');
                }}
              />
            )}
          </TabsContent>
          <TabsContent
            value="candidates"
            className="flex min-h-0 flex-1 flex-col"
          >
            {analysis && (
              <ApiCandidateChecklist
                analysis={analysis}
                disabled={
                  hub.loading ||
                  hub.stale ||
                  externalChange ||
                  pendingPersistence
                }
                selectedId={
                  selection.routeId ??
                  analysis.storyFlows.find(
                    (flow) => flow.storyId === initialStoryId,
                  )?.steps[0]?.routeId ??
                  null
                }
                onInspect={(id) => setSelection({ routeId: id })}
                onUpdate={hub.updateSelection}
                onSelectStory={(id) => {
                  setActiveStoryId(id);
                  setInitialNegativeId(undefined);
                  setView('bruno');
                }}
                onOpenReview={(routeId, negativeId) => {
                  setSelection({ routeId: routeId ?? null, focus: true });
                  setActiveStoryId(null);
                  setInitialNegativeId(negativeId);
                  setView('bruno');
                }}
                onFocusEntity={onFocusEntity}
              />
            )}
          </TabsContent>
          <TabsContent value="bruno" className="flex min-h-0 flex-1 flex-col">
            {analysis && (
              <>
                <DeliveryAcceptancePreview
                  analysis={analysis}
                  storyId={activeStoryId}
                />
                <FlowReviewWorkspace
                  analysis={analysis}
                  activeStoryId={activeStoryId}
                  onSelectStory={setActiveStoryId}
                  selectedRouteId={selection.routeId}
                  selectedStepRef={selection.stepRef}
                  initialNegativeId={initialNegativeId}
                  onReturnToCandidates={() => {
                    setActiveStoryId(null);
                    setView('candidates');
                  }}
                  focusSelectedRoute={selection.focus}
                  onSelectRoute={(routeId, stepRef, focus) =>
                    setSelection({ routeId, stepRef, focus })
                  }
                  stale={!current}
                  onFocusEntity={onFocusEntity}
                  onDebugFlow={onDebugFlow}
                />
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <DeliveryFrontierPane
        analysis={analysis}
        current={current}
        onJumpToAssumption={onJumpToAssumption}
      />
    </section>
  );
};
