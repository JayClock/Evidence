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
import type { FlowFilter } from '../../model/filterFlowSpine';
import type { HealthAction } from '../../model/modelHealthFindings';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import { DeliveryCopyButton } from './DeliveryCopyButton';
import { DeliveryStatusDetails } from './DeliveryStatusDetails';
import { StoryGapRadar } from './StoryGapRadar';
import { FlowReviewWorkspace } from './FlowReviewWorkspace';
import {
  DeliveryPreflightBar,
  type PreflightFinding,
  type PreflightStoryProgress,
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
  openTarget?: { storyId?: string; routeId?: string };
  checkRequest?: number;
  stories?: readonly PreflightStoryProgress[];
  checkError?: string | null;
  checkCurrent?: boolean;
  checkContext?: ReactNode;
  pendingPersistence: boolean;
  externalChange: boolean;
  sync?: DeliverySyncStatus | null;
  acceptance?: AcceptanceSyncStatus | null;
  findings?: readonly Finding[];
  checking?: boolean;
  onCheck?: () => void;
  onHealthAction?: (action: HealthAction, finding: Finding) => void;
  canLocate?: (finding: Finding) => boolean;
  canDebug?: (finding: Finding) => boolean;
  canRestore?: boolean;
  preflightInitiallyExpanded?: boolean;
  busy?: boolean;
  onRepairBlockers?: () => void;
  renderScenarioAction?: (storyId: string | null) => ReactNode;
  onFocusEntity?: (entityRef: string, lens?: 'engineering') => void;
  onDebugStep?: (storyId: string, intent: ChainStepOpenIntent) => void;
  onJumpToFrontier?: (target: DeliveryFrontierTarget) => void;
}

function DeliverySurface({
  open,
  onOpenChange,
  onCloseAutoFocus,
  checkingView,
  children,
}: Pick<DeliverySheetProps, 'open' | 'onOpenChange' | 'onCloseAutoFocus'> & {
  checkingView: boolean;
  children: ReactNode;
}) {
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
        side="center"
        className={
          checkingView
            ? 'max-w-[750px]'
            : 'h-[min(84dvh,54rem)] max-w-(--spacing-delivery-sheet-max-width)'
        }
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
        {children}
      </SheetContent>
    </Sheet>
  );
}

export function DeliverySheet<Finding extends PreflightFinding>({
  open,
  onOpenChange,
  onCloseAutoFocus,
  openTarget,
  checkRequest,
  stories,
  checkError,
  checkCurrent,
  checkContext,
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
  canDebug,
  canRestore,
  preflightInitiallyExpanded,
  busy,
  onRepairBlockers,
  renderScenarioAction,
  onFocusEntity,
  onDebugStep,
  onJumpToFrontier,
}: DeliverySheetProps<Finding>) {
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
  const [selectedNegativeId, setSelectedNegativeId] = useState<string>();
  const [selection, setSelection] = useState<{
    routeId: string | null;
    stepRef?: string;
    focus?: boolean;
  }>({ routeId: initialRouteId ?? null });

  const [checkingView, setCheckingView] = useState(
    preflightInitiallyExpanded ?? false,
  );
  const checkButton = useRef<HTMLButtonElement>(null);
  const checkHandled = useRef<number>(undefined);
  const targetHandled = useRef<typeof openTarget>(undefined);
  const [contextFilter, setContextFilter] = useState<string>();
  const [flowFilter, setFlowFilter] = useState<FlowFilter>('all');
  const [flowMode, setFlowMode] = useState('routes');
  const [showReads, setShowReads] = useState<boolean>();
  const [compiledExpanded, setCompiledExpanded] = useState<boolean>();
  const scrollRoot = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef<
    Partial<Record<DeliveryTab | 'check', number>>
  >({});
  const view = checkingView ? 'check' : tab;
  useLayoutEffect(() => {
    if (open && scrollRoot.current)
      scrollRoot.current.scrollTop = scrollPositions.current[view] ?? 0;
  }, [open, view]);
  useLayoutEffect(() => {
    if (
      !open ||
      checkRequest === undefined ||
      checkHandled.current === checkRequest
    )
      return;
    checkHandled.current = checkRequest;
    setCheckingView(true);
    checkButton.current?.focus({ preventScroll: true });
  }, [open, checkRequest]);
  useLayoutEffect(() => {
    if (!open || !openTarget || targetHandled.current === openTarget) return;
    targetHandled.current = openTarget;
    setCheckingView(false);
    if (openTarget.routeId || openTarget.storyId) {
      setContextFilter(undefined);
      setStoryFilter(openTarget.storyId);
      setSelection({
        routeId: openTarget.routeId ?? null,
        focus: !!openTarget.routeId,
      });
      scrollPositions.current.openapi = 0;
      if (scrollRoot.current) scrollRoot.current.scrollTop = 0;
    }
  }, [open, openTarget]);
  const { analysis } = hub;
  const current = analysis !== null && !hub.loading && !hub.stale && !hub.error;
  const allowDebug = current && !pendingPersistence && !externalChange;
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
    ready:
      current &&
      (checkCurrent ?? true) &&
      !externalChange &&
      !pendingPersistence,
    initiallyExpanded: preflightInitiallyExpanded,
    expandRequest:
      checkingView &&
      (findings?.some(({ blocking }) => blocking) || checkContext)
        ? checkRequest
        : undefined,
    stories: checkingView ? stories : undefined,
    error: checkError,
    context: checkingView ? checkContext : undefined,
    busy,
    onCheck: onCheck ?? (() => hub.refresh?.()),
    onRepairBlockers,
  };
  const revealEntity = current && !externalChange ? onFocusEntity : undefined;
  const openArtifact = (key: DeliveryTab) => {
    setCheckingView(false);
    onTabChange(key);
  };
  return (
    <DeliverySurface
      {...{ open, onOpenChange, onCloseAutoFocus, checkingView }}
    >
      <Tabs
        aria-label="交付中枢"
        activationMode="manual"
        value={checkingView ? '' : tab}
        onValueChange={(key) => {
          if (key !== 'openapi' && key !== 'diff' && key !== 'bruno') return;
          setSelection((value) =>
            value.focus ? { ...value, focus: false } : value,
          );
          openArtifact(key);
        }}
        className="@container/delivery-main flex min-h-0 flex-1 flex-col"
      >
        <header className="shrink-0 px-[22px] pt-6">
          <SheetTitle className="mb-3 text-[17px] font-semibold">
            交付中心
          </SheetTitle>
          <div className="flex flex-wrap items-center gap-x-2 border-b border-border">
            <Button
              ref={checkButton}
              variant="ghost"
              size="sm"
              className={cn(
                'h-8 shrink-0 rounded-none border-b-2 border-transparent px-0 text-xs text-muted-foreground',
                checkingView && 'border-primary font-semibold text-primary',
              )}
              aria-expanded={checkingView}
              aria-controls="delivery-preflight"
              onClick={() => setCheckingView(true)}
            >
              交付前检查
            </Button>
            <TabsList
              aria-label="交付视图"
              variant="underline"
              className="h-8 border-b-0"
            >
              <TabsTrigger className="h-8 text-xs" value="openapi">
                OpenAPI 3.1 契约
              </TabsTrigger>
              <TabsTrigger className="h-8 text-xs" value="diff">
                会话变更 (Diff)
              </TabsTrigger>
              <TabsTrigger className="h-8 text-xs" value="bruno">
                Bruno 黑盒验收
              </TabsTrigger>
            </TabsList>
          </div>
        </header>
        {!checkingView && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-[22px] py-2">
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
              <PopoverContent
                aria-label="交付状态"
                align="end"
                className="w-72"
              >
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
        )}
        <div
          ref={scrollRoot}
          onScroll={(event) =>
            (scrollPositions.current[view] = event.currentTarget.scrollTop)
          }
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          data-delivery-scroll
        >
          {(checkingView || checkRequest === undefined) && (
            <div id="delivery-preflight">
              {findings && !fallbackFindings.length ? (
                <DeliveryPreflightBar
                  {...preflight}
                  findings={findings}
                  onAction={onHealthAction}
                  canLocate={canLocate}
                  canDebug={allowDebug ? canDebug : undefined}
                  canRestore={canRestore}
                />
              ) : (
                <DeliveryPreflightBar
                  {...preflight}
                  findings={[...fallbackFindings, ...(findings ?? [])]}
                />
              )}
            </div>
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
            <p className="p-4 text-xs text-muted-foreground">
              正在生成接口预览…
            </p>
          )}
          <TabsContent
            value="openapi"
            hidden={checkingView || tab !== 'openapi'}
          >
            {analysis && (
              <StoryGapRadar
                context={contextFilter}
                onContext={setContextFilter}
                focusSelection={selection.focus}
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
                  setSelectedNegativeId(undefined);
                  setCompiledExpanded(undefined);
                  openArtifact('bruno');
                }}
                onOpenReview={(routeId, negativeId) => {
                  setSelection({ routeId: routeId ?? null, focus: true });
                  setActiveStoryId(null);
                  setSelectedNegativeId(negativeId);
                  openArtifact('bruno');
                }}
                onFocusEntity={revealEntity}
              />
            )}
          </TabsContent>
          <TabsContent value="diff" hidden={checkingView || tab !== 'diff'}>
            {analysis && (
              <IncrementalDiffPanel
                analysis={analysis}
                stale={!current}
                onFocusEntity={revealEntity}
                modelDiff={hub.modelDiff}
                heading={<h2 className="font-semibold">会话增量变更</h2>}
              />
            )}
          </TabsContent>
          <TabsContent value="bruno" hidden={checkingView || tab !== 'bruno'}>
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
                      openArtifact('openapi');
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
                  expanded={compiledExpanded}
                  onExpanded={setCompiledExpanded}
                  onDebugStep={allowDebug ? onDebugStep : undefined}
                />
                {!standalone && (
                  <FlowReviewWorkspace
                    analysis={analysis}
                    activeStoryId={activeStoryId}
                    onSelectStory={setActiveStoryId}
                    selectedRouteId={selection.routeId}
                    selectedStepRef={selection.stepRef}
                    selectedNegativeId={selectedNegativeId}
                    onSelectNegative={setSelectedNegativeId}
                    filter={flowFilter}
                    onFilter={setFlowFilter}
                    mode={flowMode}
                    onMode={setFlowMode}
                    showReads={showReads}
                    onShowReads={setShowReads}
                    onReturnToStories={() => {
                      setActiveStoryId(null);
                      openArtifact('openapi');
                    }}
                    focusSelectedRoute={selection.focus}
                    onSelectRoute={(routeId, stepRef, focus) =>
                      setSelection({ routeId, stepRef, focus })
                    }
                    stale={!current}
                    onFocusEntity={revealEntity}
                    onDebugStep={allowDebug ? onDebugStep : undefined}
                  />
                )}
              </>
            )}
          </TabsContent>
        </div>
      </Tabs>
    </DeliverySurface>
  );
}
