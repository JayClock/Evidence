import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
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
import {
  DeliveryPreflightBar,
  type PreflightFinding,
  type PreflightAction,
} from './DeliveryPreflightBar';
import {
  AcceptanceFrontierBanner,
  type DeliveryFrontierTarget,
} from './AcceptanceFrontierBanner';
import { IncrementalDiffPanel } from './IncrementalDiffPanel';
import { DeliveryAcceptancePreview } from './DeliveryAcceptancePreview';

export type DeliveryTab = 'openapi' | 'diff' | 'bruno';

export interface DeliverySheetProps<
  Finding extends PreflightFinding = PreflightFinding,
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  tab: DeliveryTab;
  onTabChange: (tab: DeliveryTab) => void;
  hub: DeliveryHubController;
  onGenerateStory?: (entityId: string, capability: string) => void;
  initialStoryId?: string | null;
  initialRouteId?: string;
  pendingPersistence: boolean;
  externalChange: boolean;
  sync?: DeliverySyncStatus | null;
  acceptance?: AcceptanceSyncStatus | null;
  findings?: readonly Finding[];
  checking?: boolean;
  onCheck?: () => void;
  onHealthAction?: (action: PreflightAction, finding: Finding) => void;
  canLocate?: (finding: Finding) => boolean;
  canRestore?: boolean;
  preflightInitiallyExpanded?: boolean;
  busy?: boolean;
  onRepairBlockers?: () => void;
  renderScenarioAction?: (storyId: string | null) => ReactNode;
  onFocusEntity?: (entityRef: string, lens?: 'engineering') => void;
  onDebugStep?: (storyId: string, intent: ChainStepOpenIntent) => void;
  onJumpToFrontier?: (target: DeliveryFrontierTarget) => void;
}

export function DeliverySheet<Finding extends PreflightFinding>({
  open,
  onOpenChange,
  onCloseAutoFocus,
  ...workspace
}: DeliverySheetProps<Finding>) {
  const content = useRef<HTMLDivElement>(null);
  const closing = useRef<HTMLDivElement | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const node = content.current;
    if (!open) {
      closing.current = node;
      return;
    }
    // Presence reuses the focus scope on reversal; Radix autofocus runs only
    // for a new mount. Do not disturb an already focused descendant.
    const reused = node && node === closing.current;
    closing.current = null;
    if (!reused || node.contains(document.activeElement)) return;
    const previous = lastFocus.current;
    if (
      previous &&
      node.contains(previous) &&
      !previous.matches(':disabled, [aria-disabled=true]')
    ) {
      previous.focus({ preventScroll: true });
    }
    if (!node.contains(document.activeElement)) {
      node
        .querySelector<HTMLElement>(
          '[role="tablist"][aria-label="交付视图"] [role="tab"][aria-selected=true]',
        )
        ?.focus({ preventScroll: true });
    }
    if (!node.contains(document.activeElement))
      node.focus({ preventScroll: true });
  }, [open]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        ref={content}
        tabIndex={-1}
        inert={!open}
        onFocusCapture={(event) => {
          if (
            open &&
            event.target !== event.currentTarget &&
            event.currentTarget.contains(event.target)
          )
            lastFocus.current = event.target;
        }}
        data-workbench-delivery=""
        className="top-(--spacing-topbar-height) h-auto w-[min(94vw,var(--spacing-delivery-sheet-max-width))] max-w-none xl:w-[min(84vw,var(--spacing-delivery-sheet-max-width))]"
        overlayClassName="top-(--spacing-topbar-height)"
        onCloseAutoFocus={(event) => {
          // FocusScope dispatches after unmount, possibly after a new open.
          if (event.target !== closing.current) {
            event.preventDefault();
            return;
          }
          closing.current = null;
          lastFocus.current = null;
          onCloseAutoFocus?.(event);
        }}
      >
        <SheetDescription className="sr-only">
          查看模型投影的接口契约和验收场景
        </SheetDescription>
        <DeliveryWorkspace {...workspace} />
      </SheetContent>
    </Sheet>
  );
}

function DeliveryWorkspace<Finding extends PreflightFinding>({
  hub,
  onGenerateStory,
  tab,
  onTabChange,
  initialStoryId,
  initialRouteId,
  pendingPersistence,
  externalChange,
  sync,
  acceptance,
  findings,
  checking,
  onCheck,
  onHealthAction,
  canLocate,
  canRestore,
  preflightInitiallyExpanded,
  busy,
  onRepairBlockers,
  renderScenarioAction,
  onFocusEntity,
  onDebugStep,
  onJumpToFrontier,
}: Omit<
  DeliverySheetProps<Finding>,
  'open' | 'onOpenChange' | 'onCloseAutoFocus'
>) {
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
  }>({ routeId: initialRouteId ?? null });

  const scrollRoot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (scrollRoot.current) scrollRoot.current.scrollTop = 0;
  }, [tab]);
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
  const fallbackFindings: PreflightFinding[] =
    !hub.stale && !findings
      ? (analysis?.issues ?? [])
          .filter(({ severity }) => severity === 'block')
          .map(({ issueId }) => ({
            id: issueId,
            label: '接口契约有一项检查待处理。',
            blocking: true,
          }))
      : [];
  const syncBlocked = [sync?.kind, acceptance?.kind].some(
    (kind) => kind === 'blocked' || kind === 'failed',
  );
  if (
    syncBlocked &&
    !(findings ?? fallbackFindings).some(({ blocking }) => blocking)
  )
    fallbackFindings.push({
      id: 'delivery-sync',
      label: '交付校验未完成，请重新检查。',
      blocking: true,
    });
  const preflight = {
    checking: checking ?? hub.loading,
    ready: current && !externalChange && !pendingPersistence,
    initiallyExpanded: preflightInitiallyExpanded,
    busy,
    onCheck: onCheck ?? (() => hub.refresh?.()),
    onRepairBlockers,
  };
  const revealEntity = current ? onFocusEntity : undefined;
  return (
    <Tabs
      aria-label="交付中枢"
      value={tab}
      onValueChange={(key) => {
        if (key !== 'openapi' && key !== 'diff' && key !== 'bruno') return;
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
          <TabsList aria-label="交付视图" indicatorValue={tab}>
            <TabsTrigger value="openapi">OpenAPI 3.1 契约</TabsTrigger>
            <TabsTrigger value="diff">会话变更 (Diff)</TabsTrigger>
            <TabsTrigger value="bruno">Bruno 黑盒验收</TabsTrigger>
          </TabsList>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab === 'bruno' ? (
            renderScenarioAction?.(activeStoryId)
          ) : (
            <>
              <Dialog>
                <DialogTrigger asChild>
                  <Button size="xs" variant="outline" disabled={!current}>
                    查看 JSON
                  </Button>
                </DialogTrigger>
                <DialogContent className="flex max-h-[85vh] w-[min(90vw,65rem)] max-w-none flex-col">
                  <DialogTitle>完整 OpenAPI JSON</DialogTitle>
                  <DialogDescription>
                    当前模型的只读 OpenAPI 3.1 契约
                  </DialogDescription>
                  <pre
                    tabIndex={0}
                    className="min-h-0 overflow-auto rounded-md bg-muted p-3 text-xs"
                  >
                    <code>
                      {analysis && JSON.stringify(analysis.openapi, null, 2)}
                    </code>
                  </pre>
                </DialogContent>
              </Dialog>
              <DeliveryCopyButton
                label="复制 OpenAPI"
                success="已复制 OpenAPI"
                getText={
                  current
                    ? () => JSON.stringify(analysis.openapi, null, 2)
                    : undefined
                }
              />
            </>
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
      <div
        ref={scrollRoot}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        data-delivery-scroll
      >
        {findings && !fallbackFindings.length ? (
          <DeliveryPreflightBar
            {...preflight}
            findings={findings}
            onAction={onHealthAction}
            canLocate={canLocate}
            canRestore={canRestore}
          />
        ) : (
          <DeliveryPreflightBar
            {...preflight}
            findings={[...fallbackFindings, ...(findings ?? [])]}
          />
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
        <TabsContent value="openapi">
          {analysis && (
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
          )}
        </TabsContent>
        <TabsContent value="diff">
          {analysis && (
            <IncrementalDiffPanel
              analysis={analysis}
              stale={!current}
              onFocusEntity={revealEntity}
              heading={<h2 className="font-semibold">会话增量变更</h2>}
            />
          )}
        </TabsContent>
        <TabsContent value="bruno">
          {analysis && (
            <>
              <AcceptanceFrontierBanner
                analysis={analysis}
                current={current}
                onJumpToFrontier={onJumpToFrontier}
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
                onDebugStep={current ? onDebugStep : undefined}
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
                  onDebugStep={onDebugStep}
                />
              )}
            </>
          )}
        </TabsContent>
      </div>
    </Tabs>
  );
}
