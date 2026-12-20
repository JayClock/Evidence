import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import { canonicalStepRef } from '@evidence/schema';
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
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
import type { AcceptanceReceipts } from '../../model/acceptanceReceipts';
import {
  caseSource,
  type ContractBrowseMode,
  type ContractBrowseView,
  type DeliveryOpenTarget,
} from '../../model/contractBrowser';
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
import {
  DeliveryAcceptancePreview,
  type DeliveryAcceptanceCaseState,
} from './DeliveryAcceptancePreview';

export type { DeliveryOpenTarget } from '../../model/contractBrowser';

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
  openTarget?: DeliveryOpenTarget;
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
  onLocateEntity?: (id: string) => void;
  onLocateStory?: (
    flowId: string,
    stepRef?: string,
    fieldName?: string,
  ) => void;
  onDebugStep?: (
    flowId: string,
    intent: ChainStepOpenIntent,
    source: 'openapi' | 'bruno',
  ) => void;
  acceptanceReceipts?: AcceptanceReceipts | null;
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
  onLocateEntity,
  onLocateStory,
  onDebugStep,
  acceptanceReceipts,
  onJumpToFrontier,
}: DeliverySheetProps<Finding>) {
  const [activeStoryId, setActiveStoryId] = useState<string | null>(
    initialStoryId ?? null,
  );
  const model = hub.session?.getDocument();
  const initialReadId = model?.readStories.find(
    (s) => s.id === initialStoryId,
  )?.id;
  const [contractMode, setContractMode] =
    useState<ContractBrowseMode>('routes');
  const [contractViews, setContractViews] = useState<
    Partial<Record<ContractBrowseMode, ContractBrowseView>>
  >(() => ({
    routes: {
      storyId: initialReadId,
      selection: initialRouteId ? { routeId: initialRouteId } : undefined,
    },
  }));
  const contractPositions = useRef<Partial<Record<ContractBrowseMode, number>>>(
    {},
  );
  const setContractView = (value: ContractBrowseView) =>
    setContractViews((previous) => ({ ...previous, [contractMode]: value }));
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
  const [flowFilter, setFlowFilter] = useState<FlowFilter>('all');
  const [flowMode, setFlowMode] = useState('routes');
  const [showReads, setShowReads] = useState<boolean>();
  const [compiledExpanded, setCompiledExpanded] = useState<boolean>();
  const [caseState, setCaseState] = useState<DeliveryAcceptanceCaseState>({
    filter: 'all',
  });
  const [diffExpanded, setDiffExpanded] = useState<string[]>([]);
  const previousSession = useRef(hub.session);
  const scrollRoot = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef<
    Partial<Record<DeliveryTab | 'check', number>>
  >({});
  const view = checkingView ? 'check' : tab;
  const attachScrollRoot = useCallback(
    (node: HTMLDivElement | null) => {
      scrollRoot.current = node;
      if (node && open) node.scrollTop = scrollPositions.current[view] ?? 0;
    },
    [open, view],
  );
  useLayoutEffect(() => {
    if (previousSession.current === hub.session) return;
    previousSession.current = hub.session;
    setActiveStoryId(initialStoryId ?? null);
    setSelection({ routeId: initialRouteId ?? null });
    setContractMode('routes');
    setContractViews({
      routes: {
        storyId: initialReadId,
        selection: initialRouteId ? { routeId: initialRouteId } : undefined,
      },
    });
    contractPositions.current = {};
    scrollPositions.current = {};
    if (scrollRoot.current) scrollRoot.current.scrollTop = 0;
    setCheckingView(preflightInitiallyExpanded ?? false);
    setFlowFilter('all');
    setFlowMode('routes');
    setShowReads(undefined);
    setSelectedNegativeId(undefined);
    setCompiledExpanded(undefined);
    setCaseState({ filter: 'all' });
    setDiffExpanded([]);
  }, [
    hub.session,
    initialStoryId,
    initialRouteId,
    initialReadId,
    preflightInitiallyExpanded,
  ]);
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
    if (
      !open ||
      !openTarget ||
      targetHandled.current === openTarget ||
      (openTarget.requestId !== undefined &&
        targetHandled.current?.requestId === openTarget.requestId)
    )
      return;
    targetHandled.current = openTarget;
    setCheckingView(false);
    if (
      openTarget.routeId !== undefined ||
      openTarget.storyId ||
      openTarget.stepRef ||
      openTarget.caseId
    ) {
      const mode = openTarget.caseId
        ? 'negative'
        : openTarget.stepRef ||
            (openTarget.storyId &&
              !openTarget.routeId &&
              !model?.readStories.some(({ id }) => id === openTarget.storyId) &&
              !model?.domainStories?.some(
                ({ id }) => id === openTarget.storyId,
              ))
          ? 'stories'
          : 'routes';
      setContractMode(mode);
      setContractViews((previous) => ({
        ...previous,
        [mode]: {
          storyId: openTarget.storyId,
          selection: openTarget,
          requested: true,
          focus:
            !!openTarget.routeId || !!openTarget.stepRef || !!openTarget.caseId,
        },
      }));
      contractPositions.current[mode] = 0;
      scrollPositions.current.openapi = 0;
      if (tab === 'openapi' && scrollRoot.current)
        scrollRoot.current.scrollTop = 0;
    }
  }, [open, openTarget, tab, model]);
  const { analysis } = hub;
  const current = analysis !== null && !hub.loading && !hub.stale && !hub.error;
  const allowDebug = current && !pendingPersistence && !externalChange;
  const allowLocation = current && !externalChange;
  const receipts = allowDebug ? acceptanceReceipts : null;
  const status = hub.error
    ? '投影失败'
    : !current
      ? '正在投影当前模型…'
      : externalChange
        ? '检测到磁盘变更'
        : pendingPersistence
          ? '模型尚未写入磁盘 · 内存预览'
          : `${analysis.reviewRoutes.length} 条接口 · ${analysis.uncoveredCapabilities.length} 项缺口`;
  const fallbackFindings: PreflightFinding[] =
    current && !findings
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
      (checkCurrent ?? !checking) &&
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
    busy: busy || !allowDebug,
    onCheck: onCheck ?? (() => hub.refresh?.()),
    onRepairBlockers: allowDebug ? onRepairBlockers : undefined,
  };
  const revealEntity =
    current && !externalChange ? (onFocusEntity ?? onLocateEntity) : undefined;
  const locateEntity = onLocateEntity ?? onFocusEntity;
  const openArtifact = (key: DeliveryTab) => {
    setCheckingView(false);
    onTabChange(key);
  };
  const browse = (mode: ContractBrowseMode, target: DeliveryOpenTarget) => {
    setContractMode(mode);
    setContractViews((previous) => ({
      ...previous,
      [mode]: {
        storyId: target.storyId,
        selection:
          target.caseId || target.routeId !== undefined ? target : undefined,
      },
    }));
    contractPositions.current[mode] = 0;
  };
  const selectAcceptanceFlow = (id: string | null) => {
    setActiveStoryId(id);
    setSelection({ routeId: null });
    setSelectedNegativeId(undefined);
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
            {tab === 'bruno' &&
              (allowDebug ? renderScenarioAction?.(activeStoryId) : null)}
            {tab === 'openapi' && (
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
                    current && !externalChange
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
                    allowDebug &&
                      sync?.kind === 'synced' &&
                      'border-success-border bg-success-subtle text-success',
                    !current &&
                      'border-warning-border bg-warning-subtle text-warning',
                  )}
                >
                  <span role="status">
                    {status}
                    {allowDebug && sync?.kind === 'synced' ? ' · 已同步' : ''}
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
          ref={attachScrollRoot}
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
                  onAction={
                    allowLocation && onHealthAction
                      ? (action, finding) => {
                          if (action === 'locate' || allowDebug)
                            onHealthAction(action, finding);
                        }
                      : undefined
                  }
                  canLocate={allowLocation ? canLocate : undefined}
                  canDebug={allowDebug ? canDebug : undefined}
                  canRestore={allowDebug && canRestore}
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
            <div className="flex items-start gap-3 bg-destructive-subtle px-4 py-2 text-xs text-destructive">
              <p role="alert" className="whitespace-pre-wrap">
                {hub.error}
              </p>
              {!checkingView && checkRequest !== undefined && (
                <Button size="xs" variant="outline" onClick={preflight.onCheck}>
                  重新检查
                </Button>
              )}
            </div>
          )}
          {!current && analysis && (
            <p className="bg-warning-subtle px-4 py-1 text-xs text-warning">
              当前显示上一次投影。当前投影完成后可复制、定位或联调。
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
                mode={contractMode}
                onMode={setContractMode}
                view={contractViews[contractMode] ?? {}}
                onView={setContractView}
                onNavigate={browse}
                listPositions={contractPositions.current}
                session={hub.session}
                onGenerate={onGenerateStory}
                analysis={analysis}
                stale={!current}
                disabled={!allowDebug}
                onOpenAcceptance={(id, target) => {
                  selectAcceptanceFlow(id);
                  setCompiledExpanded(true);
                  setSelection({
                    routeId: target?.routeId ?? null,
                    stepRef: target?.stepRef,
                  });
                  setSelectedNegativeId(target?.caseId);
                  setCaseState((previous) => ({
                    filter: target?.caseId
                      ? 'negative'
                      : target?.stepRef
                        ? 'positive'
                        : previous.filter,
                    ...(target?.stepRef && {
                      selection: {
                        storyId: id,
                        stepRef: target.stepRef,
                        ...(target.caseId && { caseId: target.caseId }),
                      },
                    }),
                  }));
                  openArtifact('bruno');
                }}
                onLocateStory={allowLocation ? onLocateStory : undefined}
                onFocusEntity={revealEntity}
                onDebugStep={
                  onDebugStep &&
                  ((id, intent) => onDebugStep(id, intent, 'openapi'))
                }
                acceptanceReceipts={receipts}
              />
            )}
          </TabsContent>
          <TabsContent value="diff" hidden={checkingView || tab !== 'diff'}>
            {analysis && (
              <IncrementalDiffPanel
                analysis={analysis}
                stale={!current}
                disabled={!allowLocation}
                onFocusEntity={locateEntity}
                onLocateStory={onLocateStory}
                expanded={diffExpanded}
                onExpandedChange={setDiffExpanded}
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
                  current={allowLocation}
                  onJumpToFrontier={onJumpToFrontier}
                />
                {standalone && (
                  <Button
                    variant="outline"
                    size="xs"
                    className="mx-2 mt-2 self-start"
                    onClick={() => openArtifact('openapi')}
                  >
                    返回故事与接口
                  </Button>
                )}
                <DeliveryAcceptancePreview
                  key={standalone?.id}
                  analysis={analysis}
                  storyId={activeStoryId}
                  standaloneTitle={standalone?.title}
                  domainSteps={
                    standalone?.type === 'domain_story'
                      ? standalone.steps.map((step, index) => ({
                          ref: canonicalStepRef(standalone.id, step.id),
                          sequence: index + 1,
                          routeId: `route.${step.operation}.${step.entityRef}`,
                        }))
                      : undefined
                  }
                  expanded={compiledExpanded ?? true}
                  onExpanded={setCompiledExpanded}
                  onSelectStory={selectAcceptanceFlow}
                  caseState={caseState}
                  onCaseStateChange={setCaseState}
                  acceptanceReceipts={receipts}
                  stale={!current}
                  onDebugStep={
                    allowDebug && onDebugStep
                      ? (id, intent) => onDebugStep(id, intent, 'bruno')
                      : undefined
                  }
                />
                {!standalone && (
                  <FlowReviewWorkspace
                    analysis={analysis}
                    activeStoryId={activeStoryId}
                    onSelectStory={selectAcceptanceFlow}
                    selectedRouteId={selection.routeId}
                    selectedStepRef={selection.stepRef}
                    selectedNegativeId={selectedNegativeId}
                    onSelectNegative={(id) => {
                      setSelectedNegativeId(id);
                      const item =
                        selection.routeId &&
                        analysis.preview.negativeDefenses[
                          selection.routeId
                        ]?.find(({ id: itemId }) => itemId === id);
                      const source = item && caseSource(item);
                      if (!id || !source) return;
                      setCaseState({
                        filter: 'negative',
                        selection: {
                          storyId: source.sourceFlowId,
                          stepRef: source.sourceStepRef,
                          caseId: id,
                        },
                      });
                      setActiveStoryId(source.sourceFlowId);
                      setCompiledExpanded(true);
                    }}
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
