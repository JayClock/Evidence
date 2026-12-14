import { useState, type ReactNode } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  Button,
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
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
import { DeliveryStatusDetails } from './DeliveryStatusDetails';
import { StoryGapRadar } from './StoryGapRadar';
import { FlowReviewWorkspace } from './FlowReviewWorkspace';
import { ContextBoundaryView } from './ContextBoundaryView';
import {
  AcceptanceFrontierBanner,
  type DeliveryFrontierTarget,
} from './AcceptanceFrontierBanner';
import { IncrementalDiffPanel } from './IncrementalDiffPanel';
import { DeliveryAcceptancePreview } from './DeliveryAcceptancePreview';

export interface DeliverySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  tab: 'openapi' | 'bruno';
  onTabChange: (tab: 'openapi' | 'bruno') => void;
  hub: DeliveryHubController;
  onGenerateStory?: (entityId: string, capability: string) => void;
  initialStoryId?: string | null;
  pendingPersistence: boolean;
  externalChange: boolean;
  sync?: DeliverySyncStatus | null;
  acceptance?: AcceptanceSyncStatus | null;
  blockers?: readonly string[];
  onOpenHealth?: () => void;
  onRepairBlockers?: () => void;
  renderScenarioAction?: (storyId: string | null) => ReactNode;
  onFocusEntity?: (entityRef: string, lens?: 'engineering') => void;
  onDebugFlow?: (storyId: string, entityRef: string, sequence?: number) => void;
  onJumpToAssumption?: (target: DeliveryFrontierTarget) => void;
}

export function DeliverySheet({
  open,
  onOpenChange,
  onCloseAutoFocus,
  ...workspace
}: DeliverySheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        data-workbench-delivery=""
        className="top-11 h-auto w-[min(94vw,1180px)] max-w-none xl:w-[min(84vw,1180px)]"
        overlayClassName="top-11 bg-foreground/[.18]"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetDescription className="sr-only">
          查看模型投影的接口契约和验收场景
        </SheetDescription>
        <DeliveryWorkspace {...workspace} />
      </SheetContent>
    </Sheet>
  );
}

const disclosure =
  'max-h-[45%] shrink-0 overflow-auto rounded-md border border-border px-2 text-xs';

function DeliveryWorkspace({
  hub,
  onGenerateStory,
  tab,
  onTabChange,
  initialStoryId,
  pendingPersistence,
  externalChange,
  sync,
  acceptance,
  blockers: suppliedBlockers,
  onOpenHealth,
  onRepairBlockers,
  renderScenarioAction,
  onFocusEntity,
  onDebugFlow,
  onJumpToAssumption,
}: Omit<DeliverySheetProps, 'open' | 'onOpenChange' | 'onCloseAutoFocus'>) {
  const [activeStoryId, setActiveStoryId] = useState<string | null>(
    initialStoryId ?? null,
  );
  const model = hub.session?.getDocument();
  const [storyFilter, setStoryFilter] = useState(
    () => model?.readStories.find((s) => s.id === initialStoryId)?.id,
  );
  const standalone =
    model?.readStories.find((s) => s.id === activeStoryId) ??
    model?.domainStories?.find((s) => s.id === activeStoryId);
  const [initialNegativeId, setInitialNegativeId] = useState<string>();
  const [selection, setSelection] = useState<{
    routeId: string | null;
    stepRef?: string;
    focus?: boolean;
  }>({ routeId: null });

  const [details, setDetails] = useState<'contract' | 'diff' | 'contexts'>();
  const { analysis } = hub;
  const current = analysis !== null && !hub.loading && !hub.stale && !hub.error;
  const status = hub.error
    ? analysis
      ? '保存失败'
      : '投影失败'
    : !current
      ? '正在投影当前模型…'
      : externalChange
        ? '检测到磁盘变更'
        : pendingPersistence
          ? '模型尚未写入磁盘'
          : `${analysis.reviewRoutes.length} 条接口 · ${analysis.uncoveredCapabilities.length} 项缺口`;
  const blockers =
    suppliedBlockers ??
    (!hub.stale
      ? analysis?.issues
          .filter(({ severity }) => severity === 'block')
          .map(() => '接口契约有一项检查待处理。')
      : []) ??
    [];
  const blocked =
    blockers.length > 0 ||
    [sync?.kind, acceptance?.kind].some(
      (kind) => kind === 'blocked' || kind === 'failed',
    );
  const revealEntity = current ? onFocusEntity : undefined;
  return (
    <Tabs
      aria-label="交付中枢"
      value={tab}
      onValueChange={(key) => {
        if (key !== 'openapi' && key !== 'bruno') return;
        setSelection((value) =>
          value.focus ? { ...value, focus: false } : value,
        );
        onTabChange(key);
      }}
      className="@container/delivery-main flex min-h-0 flex-1 flex-col bg-background"
    >
      <div className="flex min-h-[52px] shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border bg-surface py-1.5 pr-12 pl-[18px]">
        <div className="flex flex-wrap items-center gap-3">
          <SheetTitle className="text-sm font-semibold">交付</SheetTitle>
          <TabsList aria-label="交付视图" variant="pills">
            <TabsTrigger value="openapi">OpenAPI 3.1 契约</TabsTrigger>
            <TabsTrigger value="bruno">Bruno 黑盒验收</TabsTrigger>
          </TabsList>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === 'bruno' ? (
            renderScenarioAction?.(activeStoryId)
          ) : (
            <DeliveryCopyButton
              label="复制 OpenAPI"
              success="已复制 OpenAPI"
              getText={
                current
                  ? () => JSON.stringify(analysis.openapi, null, 2)
                  : undefined
              }
            />
          )}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                size="xs"
                variant="outline"
                aria-label={`交付状态，${status}`}
                className={cn(
                  'rounded-full px-2.5 tabular-nums',
                  current &&
                    sync?.kind === 'synced' &&
                    'border-success-border bg-success-subtle text-success',
                  !current &&
                    'border-warning-border bg-warning-subtle text-warning',
                )}
              >
                <span role="status">
                  {status}
                  {current && sync?.kind === 'synced' ? ' · 已同步' : ''}
                </span>
              </Button>
            </PopoverTrigger>
            <PopoverContent aria-label="交付状态" align="end" className="w-72">
              <DeliveryStatusDetails
                analysis={analysis}
                stale={!current}
                sync={sync}
                acceptance={acceptance}
                onFocusEntity={revealEntity}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>
      {blocked && (
        <section
          aria-label="交付阻断"
          className="shrink-0 space-y-2 border-b border-destructive/30 bg-destructive-subtle px-[18px] py-2.5 text-sm text-destructive"
        >
          <h3 className="font-semibold">
            {Math.max(1, blockers.length)} 项阻断交付
          </h3>
          <ul className="list-disc space-y-0.5 pl-4 text-xs">
            {(blockers.length
              ? blockers.slice(0, 3)
              : ['交付校验未完成，请重新检查。']
            ).map((reason, index) => (
              <li key={`${index}-${reason}`}>{reason}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {onOpenHealth && (
              <Button size="xs" variant="outline" onClick={onOpenHealth}>
                查看全部检查
              </Button>
            )}
            {onRepairBlockers && (
              <Button size="xs" variant="outline" onClick={onRepairBlockers}>
                让 AI 修复阻断项
              </Button>
            )}
          </div>
        </section>
      )}
      {hub.error && (
        <p
          role="alert"
          className="bg-destructive-subtle px-4 py-2 text-xs whitespace-pre-wrap text-destructive"
        >
          {hub.error}
        </p>
      )}
      {hub.stale && analysis && (
        <p className="bg-warning-subtle px-4 py-1 text-xs text-warning">
          当前显示上一次投影，暂不可复制或定位画布。
        </p>
      )}
      {!analysis && !hub.error && (
        <p className="p-4 text-xs text-muted-foreground">正在生成接口预览…</p>
      )}
      <TabsContent value="openapi" className="flex min-h-0 flex-1 flex-col">
        {analysis && (
          <>
            <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-border bg-surface px-[18px] py-2">
              <Button
                type="button"
                size="xs"
                variant={details === 'diff' ? 'secondary' : 'outline'}
                aria-expanded={details === 'diff'}
                onClick={() =>
                  setDetails(details === 'diff' ? undefined : 'diff')
                }
              >
                会话增量变更
              </Button>
              <Button
                type="button"
                size="xs"
                variant={details === 'contexts' ? 'secondary' : 'outline'}
                aria-expanded={details === 'contexts'}
                onClick={() =>
                  setDetails(details === 'contexts' ? undefined : 'contexts')
                }
              >
                上下文边界
              </Button>
              <Button
                type="button"
                size="xs"
                variant={details === 'contract' ? 'secondary' : 'outline'}
                aria-expanded={details === 'contract'}
                onClick={() =>
                  setDetails(details === 'contract' ? undefined : 'contract')
                }
              >
                完整 OpenAPI 契约
              </Button>
            </div>
            {details === 'contract' && (
              <pre tabIndex={0} className={`${disclosure} mx-3 mb-2 py-2`}>
                <code>{JSON.stringify(analysis.openapi, null, 2)}</code>
              </pre>
            )}
            {details === 'diff' && (
              <div className="flex max-h-[55%] min-h-32 shrink-0 flex-col overflow-auto border-b border-border">
                <IncrementalDiffPanel
                  analysis={analysis}
                  stale={!current}
                  onFocusEntity={revealEntity}
                  heading={<h2 className="font-semibold">会话增量变更</h2>}
                />
              </div>
            )}
            {details === 'contexts' && (
              <div className="flex max-h-[55%] min-h-32 shrink-0 flex-col overflow-auto border-b border-border">
                <ContextBoundaryView
                  analysis={analysis}
                  onSelectRoute={(id) => {
                    setActiveStoryId(null);
                    setStoryFilter(undefined);
                    setSelection({ routeId: id });
                    setDetails(undefined);
                  }}
                />
              </div>
            )}
            <StoryGapRadar
              filter={storyFilter}
              onFilter={setStoryFilter}
              session={hub.session}
              onGenerate={onGenerateStory}
              analysis={analysis}
              disabled={!current || externalChange || pendingPersistence}
              selectedId={
                selection.routeId ??
                analysis.storyFlows.find(
                  ({ storyId }) => storyId === initialStoryId,
                )?.steps[0]?.routeId ??
                null
              }
              onInspect={(routeId) => setSelection({ routeId })}
              onSelectStory={(id) => {
                setActiveStoryId(id);
                setInitialNegativeId(undefined);
                onTabChange('bruno');
              }}
              onOpenReview={(routeId, negativeId) => {
                setSelection({ routeId: routeId ?? null, focus: true });
                setActiveStoryId(null);
                setInitialNegativeId(negativeId);
                onTabChange('bruno');
              }}
              onFocusEntity={revealEntity}
            />
          </>
        )}
      </TabsContent>
      <TabsContent value="bruno" className="flex min-h-0 flex-1 flex-col">
        {analysis && (
          <>
            <AcceptanceFrontierBanner
              analysis={analysis}
              current={current}
              onJumpToAssumption={onJumpToAssumption}
            />
            {standalone && (
              <Button
                variant="outline"
                size="xs"
                className="mx-2 mt-2 self-start"
                onClick={() => {
                  setStoryFilter(standalone.id);
                  onTabChange('openapi');
                }}
              >
                返回故事与接口
              </Button>
            )}
            <DeliveryAcceptancePreview
              key={standalone?.id}
              analysis={analysis}
              storyId={activeStoryId}
              standaloneTitle={standalone?.title}
            />
            {!standalone && (
              <FlowReviewWorkspace
                analysis={analysis}
                activeStoryId={activeStoryId}
                onSelectStory={setActiveStoryId}
                selectedRouteId={selection.routeId}
                selectedStepRef={selection.stepRef}
                initialNegativeId={initialNegativeId}
                onReturnToStories={() => {
                  setActiveStoryId(null);
                  onTabChange('openapi');
                }}
                focusSelectedRoute={selection.focus}
                onSelectRoute={(routeId, stepRef, focus) =>
                  setSelection({ routeId, stepRef, focus })
                }
                stale={!current}
                onFocusEntity={revealEntity}
                onDebugFlow={onDebugFlow}
              />
            )}
          </>
        )}
      </TabsContent>
    </Tabs>
  );
}
