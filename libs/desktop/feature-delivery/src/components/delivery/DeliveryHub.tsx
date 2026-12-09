import { useState, type ReactNode } from 'react';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Button,
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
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

const views = {
  'flow-review': 'API 候选清单',
  contexts: '上下文边界',
} as const;
type DeliveryView = keyof typeof views;

export interface DeliveryHubProps {
  hub: DeliveryHubController;
  initialStoryId?: string | null;
  projectName: string;
  pendingPersistence: boolean;
  externalChange: boolean;
  sync?: DeliverySyncStatus | null;
  acceptance?: AcceptanceSyncStatus | null;
  renderScenarioAction?: (storyId: string | null) => ReactNode;
  onFocusEntity?: (entityRef: string, lens?: 'engineering') => void;
  onDebugFlow?: (storyId: string, entityRef: string) => void;
  onClose: () => void;
  onRestoreFocus: () => void;
}

export const DeliveryHub = ({
  hub,
  initialStoryId,
  projectName,
  pendingPersistence,
  externalChange,
  sync,
  acceptance,
  renderScenarioAction,
  onClose,
  onFocusEntity,
  onDebugFlow,
  onRestoreFocus,
}: DeliveryHubProps) => {
  const [view, setView] = useState<DeliveryView>('flow-review');
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [initialNegativeId, setInitialNegativeId] = useState<string>();
  const [selection, setSelection] = useState<{
    routeId: string | null;
    stepRef?: string;
    focus?: boolean;
  }>({ routeId: null });
  const { analysis } = hub;
  const current = analysis !== null && !hub.loading && !hub.stale && !hub.error;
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
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        fullScreen
        showClose={false}
        aria-describedby={undefined}
        className="flex min-h-0 flex-col bg-background"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onRestoreFocus();
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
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
          <header className="evidence-drag-region flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-surface py-1 pe-4 ps-[var(--evidence-traffic-light-space)]">
            <div className="evidence-no-drag flex min-w-0 items-center gap-2 text-xs">
              <span
                className="max-w-52 truncate font-semibold"
                title={projectName}
              >
                {projectName}
              </span>
              <span aria-hidden="true" className="text-border-strong">
                /
              </span>
              <DialogTitle className="shrink-0 text-xs">
                交付与导出中枢
              </DialogTitle>
            </div>
            <TabsList
              aria-label="交付视图"
              className="evidence-no-drag flex flex-wrap gap-1 rounded-md bg-muted p-1"
            >
              {(Object.keys(views) as DeliveryView[]).map((key) => (
                <TabsTrigger key={key} value={key}>
                  {views[key]}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="evidence-no-drag flex flex-wrap items-center gap-2">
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
              <DialogClose asChild>
                <Button>返回工作台</Button>
              </DialogClose>
            </div>
          </header>
          <DeliveryStatusBar
            analysis={analysis}
            stale={!current}
            sync={sync}
            acceptance={acceptance}
            onFocusEntity={onFocusEntity}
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
          <TabsContent
            value="contexts"
            className="flex min-h-0 flex-1 flex-col"
          >
            {analysis && (
              <ContextBoundaryView
                analysis={analysis}
                onSelectRoute={(id) => {
                  setActiveStoryId(null);
                  setReviewOpen(false);
                  setSelection({ routeId: id, focus: true });
                  setView('flow-review');
                }}
              />
            )}
          </TabsContent>
          <TabsContent
            value="flow-review"
            className="flex min-h-0 flex-1 flex-col"
          >
            {analysis && !reviewOpen && (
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
                  setReviewOpen(true);
                }}
                onOpenReview={(routeId, negativeId) => {
                  setSelection({ routeId: routeId ?? null, focus: true });
                  setActiveStoryId(null);
                  setInitialNegativeId(negativeId);
                  setReviewOpen(true);
                }}
                onFocusEntity={onFocusEntity}
              />
            )}
            {analysis && reviewOpen && (
              <FlowReviewWorkspace
                analysis={analysis}
                activeStoryId={activeStoryId}
                onSelectStory={setActiveStoryId}
                selectedRouteId={selection.routeId}
                selectedStepRef={selection.stepRef}
                initialNegativeId={initialNegativeId}
                onReturnToCandidates={() => {
                  setActiveStoryId(null);
                  setReviewOpen(false);
                }}
                focusSelectedRoute={selection.focus}
                onSelectRoute={(routeId, stepRef, focus) =>
                  setSelection({ routeId, stepRef, focus })
                }
                stale={!current}
                onFocusEntity={onFocusEntity}
                onDebugFlow={onDebugFlow}
              />
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
