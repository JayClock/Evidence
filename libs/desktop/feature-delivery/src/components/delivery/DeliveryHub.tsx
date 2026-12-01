import { useState, type ReactNode } from 'react';
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Badge,
  Button,
  cn,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@evidence-poc/desktop-ui-kit';
import type {
  AcceptanceSyncStatus,
  ContextDeliveryStatus,
} from '@evidence-poc/desktop-contracts/delivery';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import {
  DeliveryArtifactsView,
  DraftSyncDetails,
} from './DeliveryArtifactsView';
import { FlowReviewWorkspace } from './FlowReviewWorkspace';
import { ServiceBoundaryView } from './ServiceBoundaryView';

const views = {
  'flow-review': '业务流审核',
  services: '服务边界',
  artifacts: '原始产物与变更日志',
} as const;
type DeliveryView = keyof typeof views;

export interface DeliveryHubProps {
  headerAction?: ReactNode;
  hub: DeliveryHubController;
  initialStoryId?: string | null;
  projectName: string;
  pendingPersistence: boolean;
  externalChange: boolean;
  sync?: ContextDeliveryStatus | null;
  acceptance?: AcceptanceSyncStatus | null;
  renderScenarioAction?: (storyId: string | null) => ReactNode;
  onFocusEntity?: (entityRef: string) => void;
  onClose: () => void;
  onRestoreFocus: () => void;
}

export const DeliveryHub = ({
  headerAction,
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
  onRestoreFocus,
}: DeliveryHubProps) => {
  const [view, setView] = useState<DeliveryView>('flow-review');
  const [activeStoryId, setActiveStoryId] = useState(initialStoryId ?? null);
  const [selection, setSelection] = useState<{
    routeId: string | null;
    stepRef?: string;
  }>({ routeId: null });
  const [artifactPath, setArtifactPath] = useState<string | null>(
    'openapi.json',
  );
  const { analysis } = hub;
  const current = analysis !== null && !hub.loading && !hub.stale && !hub.error;
  const status = hub.error
    ? '投影失败'
    : !current
      ? '正在投影当前模型…'
      : externalChange
        ? '检测到磁盘变更 · 仍基于编辑会话'
        : pendingPersistence
          ? '画布预览 · 模型尚未写入磁盘'
          : '当前模型预览';
  const blocked = current
    ? analysis.issues.filter((issue) => issue.severity === 'block').length
    : 0;
  const warnings = current
    ? analysis.issues.filter((issue) => issue.severity === 'warn').length
    : 0;
  const gateLabel = !current
    ? '—'
    : blocked
      ? `${blocked} 项阻断`
      : warnings
        ? `${warnings} 项警告`
        : '无 API 阻断';
  const diffLabel =
    current && analysis.diff
      ? `${analysis.apiSummary.breakingChangeCount} 项`
      : '—';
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
          onValueChange={(key) => setView(key as DeliveryView)}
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
              {renderScenarioAction?.(activeStoryId)}
              <DialogClose asChild>
                <Button>返回工作台</Button>
              </DialogClose>
              {headerAction}
            </div>
          </header>
          <div className="flex shrink-0 flex-wrap items-start gap-x-4 gap-y-1 border-b border-border bg-surface px-4 py-2 text-[11px]">
            <dl className="flex flex-wrap gap-3">
              <div className="flex items-center gap-1.5">
                <dt>API 草稿校验</dt>
                <dd>
                  <Badge
                    variant={
                      blocked
                        ? 'destructive'
                        : warnings
                          ? 'warning'
                          : 'secondary'
                    }
                  >
                    {gateLabel}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center gap-1.5">
                <dt>会话破坏性变更</dt>
                <dd>
                  <Badge
                    variant={
                      current && analysis.diff?.hasBreakingChanges
                        ? 'destructive'
                        : 'secondary'
                    }
                  >
                    {diffLabel}
                  </Badge>
                </dd>
              </div>
            </dl>
            {view !== 'artifacts' ? <DraftSyncDetails sync={sync} /> : null}
          </div>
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
          <TabsContent
            value="artifacts"
            className="flex min-h-0 flex-1 flex-col"
          >
            <DeliveryArtifactsView
              analysis={analysis}
              path={artifactPath}
              onSelectPath={setArtifactPath}
              stale={!current}
              onFocusEntity={onFocusEntity}
              sync={sync}
              acceptance={acceptance}
            />
          </TabsContent>
          {view !== 'artifacts' && !analysis && !hub.error && (
            <p className="p-4 text-xs text-muted-foreground">
              正在生成业务流预览…
            </p>
          )}
          <TabsContent
            value="services"
            className="flex min-h-0 flex-1 flex-col"
          >
            {analysis && (
              <ServiceBoundaryView
                analysis={analysis}
                onSelectRoute={(id) => {
                  const story = analysis.storyFlows.find(
                    (flow) => flow.storyId === activeStoryId,
                  );
                  if (!story?.steps.some((step) => step.routeId === id))
                    setActiveStoryId(null);
                  if (selection.routeId !== id) setSelection({ routeId: id });
                  setView('flow-review');
                }}
              />
            )}
          </TabsContent>
          <TabsContent
            value="flow-review"
            className="flex min-h-0 flex-1 flex-col"
          >
            {analysis && (
              <FlowReviewWorkspace
                analysis={analysis}
                activeStoryId={activeStoryId}
                onSelectStory={setActiveStoryId}
                selectedRouteId={selection.routeId}
                selectedStepRef={selection.stepRef}
                onSelectRoute={(routeId, stepRef) =>
                  setSelection({ routeId, stepRef })
                }
                stale={!current}
                onFocusEntity={onFocusEntity}
              />
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
