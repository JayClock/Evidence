import { deliveryCaseSource as caseSource } from '@evidence/acceptance-compiler';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import { canonicalStepRef } from '@evidence/schema';
import {
  useCallback,
  useEffect,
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
  type ContractBrowseMode,
  type ContractBrowseView,
  type DeliveryOpenTarget,
} from '../../model/contractBrowser';
import {
  captureConceptPosition,
  restoreConceptPosition,
  type ConceptSurfacePosition,
  type DeliveryConceptLookup,
} from '../../model/conceptNavigation';
import type { HealthAction } from '../../model/modelHealthFindings';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import type { DocumentationOperation } from '@evidence/desktop-contracts/delivery';
import { DeliveryCopyButton } from './DeliveryCopyButton';
import { DevelopmentProducts } from './DevelopmentProducts';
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

export interface DeliveryConceptState {
  tab: DeliveryTab;
  mode: ContractBrowseMode;
  views: Partial<Record<ContractBrowseMode, ContractBrowseView>>;
  listPositions: Partial<Record<ContractBrowseMode, number>>;
  position: ConceptSurfacePosition;
  checksExpanded: boolean;
  acceptance: {
    storyId: string | null;
    selection: { routeId: string | null; stepRef?: string; focus?: boolean };
    negativeId?: string;
    filter: FlowFilter;
    mode: string;
    showReads?: boolean;
    compiledExpanded?: boolean;
    cases: DeliveryAcceptanceCaseState;
  };
}

export interface DeliverySheetProps<
  Finding extends PreflightFinding = PreflightFinding,
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
  onViewConcept?: DeliveryConceptLookup;
  onCaptureConceptState?: (state: DeliveryConceptState) => void;
  restoreConceptState?: { requestId: number; state: DeliveryConceptState };
  returnAction?: { label: string; run: () => void };
  preserveSelectionOnOpen?: boolean;
  tab: DeliveryTab;
  onTabChange: (tab: DeliveryTab) => void;
  hub: DeliveryHubController;
  onGenerateStory?: (entityId: string, capability: string) => void;
  openDocumentation?: (target: DocumentationOperation) => Promise<void>;
  initialStoryId?: string | null;
  initialStepRef?: string | undefined;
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
  children,
}: Pick<DeliverySheetProps, 'open' | 'onOpenChange' | 'onCloseAutoFocus'> & {
  children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  const closing = useRef<HTMLDivElement | null>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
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
        className="h-[min(calc(100dvh-3rem),60rem)] max-w-(--spacing-delivery-sheet-max-width) overflow-hidden"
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
  onViewConcept,
  onCaptureConceptState,
  restoreConceptState,
  returnAction,
  preserveSelectionOnOpen,
  openTarget,
  checkRequest,
  stories,
  checkError,
  checkCurrent,
  checkContext,
  hub,
  onGenerateStory,
  openDocumentation,
  tab,
  onTabChange,
  initialStoryId,
  initialStepRef,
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
  const defaultMode: ContractBrowseMode =
    !initialRouteId &&
    (initialReadId || model?.stories.some(({ id }) => id === initialStoryId))
      ? 'stories'
      : 'routes';
  const [contractMode, setContractMode] =
    useState<ContractBrowseMode>(defaultMode);
  const [contractViews, setContractViews] = useState<
    Partial<Record<ContractBrowseMode, ContractBrowseView>>
  >(() => ({
    stories: {
      storyId:
        defaultMode === 'stories' ? (initialStoryId ?? undefined) : undefined,
    },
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
  const [selection, setSelection] = useState<
    DeliveryConceptState['acceptance']['selection']
  >({ routeId: initialRouteId ?? null });

  const [checksExpanded, setChecksExpanded] = useState(
    preflightInitiallyExpanded ?? false,
  );
  const checkButton = useRef<HTMLButtonElement>(null);
  const attachCheckButton = useCallback(
    (node: HTMLButtonElement | null) => {
      checkButton.current = node;
      if (
        node &&
        checksExpanded &&
        !node
          .closest('[data-workbench-delivery]')
          ?.contains(document.activeElement)
      )
        node.focus({ preventScroll: true });
    },
    [checksExpanded],
  );
  const checkHandled = useRef<number>(undefined);
  const entryHandled = useRef<{
    open: boolean;
    check: number | undefined;
    target: DeliveryOpenTarget | undefined;
  }>(undefined);
  const targetHandled = useRef<typeof openTarget>(undefined);
  const restoreHandled = useRef<number>(undefined);
  const [restorePosition, setRestorePosition] =
    useState<typeof restoreConceptState>();
  const restorePositionHandled = useRef<number>(undefined);
  const [flowFilter, setFlowFilter] = useState<FlowFilter>('all');
  const [flowMode, setFlowMode] = useState('routes');
  const [showReads, setShowReads] = useState<boolean>();
  const [compiledExpanded, setCompiledExpanded] = useState<boolean>();
  const [caseState, setCaseState] = useState<DeliveryAcceptanceCaseState>({
    filter: 'all',
  });
  const [diffExpanded, setDiffExpanded] = useState<string[]>([]);
  const previousSession = useRef(hub.session);
  const opened = useRef(false);
  const scrollRoot = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef<
    Partial<Record<DeliveryTab | 'check', number>>
  >({});
  const view = checksExpanded ? 'check' : tab;
  const { analysis } = hub;
  const current = analysis !== null && !hub.loading && !hub.stale && !hub.error;
  const attachScrollRoot = useCallback(
    (node: HTMLDivElement | null) => {
      scrollRoot.current = node;
      if (!node || !open) return;
      node.scrollTop = scrollPositions.current[view] ?? 0;
      if (
        node.parentElement &&
        current &&
        restorePosition &&
        restorePosition.state.tab === tab &&
        restorePositionHandled.current !== restorePosition.requestId
      ) {
        restorePositionHandled.current = restorePosition.requestId;
        restoreConceptPosition(
          node.parentElement,
          restorePosition.state.position,
        );
        // A ref can reattach before the restored scroll event is dispatched.
        scrollPositions.current[view] = node.scrollTop;
      }
    },
    [open, view, current, tab, restorePosition],
  );
  useLayoutEffect(() => {
    // The editor mounts the sheet before the user has selected a story.
    // Seed both browsers on the first open, then preserve their independent state.
    if (previousSession.current === hub.session && (!open || opened.current))
      return;
    opened.current = open;
    previousSession.current = hub.session;
    entryHandled.current = undefined;
    setActiveStoryId(initialStoryId ?? null);
    setSelection({ routeId: initialRouteId ?? null });
    setContractMode(defaultMode);
    setContractViews({
      stories: {
        storyId:
          defaultMode === 'stories' ? (initialStoryId ?? undefined) : undefined,
      },
      routes: {
        storyId: initialReadId,
        selection: initialRouteId ? { routeId: initialRouteId } : undefined,
      },
    });
    contractPositions.current = {};
    scrollPositions.current = {};
    if (scrollRoot.current) scrollRoot.current.scrollTop = 0;
    setChecksExpanded(preflightInitiallyExpanded ?? false);
    setFlowFilter('all');
    setFlowMode('routes');
    setShowReads(undefined);
    setSelectedNegativeId(undefined);
    setCompiledExpanded(undefined);
    setCaseState({ filter: 'all' });
    setDiffExpanded([]);
    setRestorePosition(undefined);
  }, [
    open,
    hub.session,
    initialStoryId,
    initialRouteId,
    initialReadId,
    defaultMode,
    preflightInitiallyExpanded,
  ]);
  useEffect(() => {
    if (
      !open ||
      checkRequest === undefined ||
      checkRequest === 0 ||
      checkHandled.current === checkRequest
    )
      return;
    checkHandled.current = checkRequest;
    setChecksExpanded(true);
    if (scrollRoot.current) scrollRoot.current.scrollTop = 0;
    checkButton.current?.focus({ preventScroll: true });
  }, [open, checkRequest]);
  useLayoutEffect(() => {
    const lastEntry = entryHandled.current;
    const checksRequested = !!checkRequest && checkRequest !== lastEntry?.check;
    const workspaceRequested =
      openTarget &&
      Object.keys(openTarget).length === 0 &&
      openTarget !== lastEntry?.target;
    entryHandled.current = { open, check: checkRequest, target: openTarget };
    const explicitTarget =
      openTarget &&
      Object.keys(openTarget).length > 0 &&
      openTarget !== targetHandled.current;
    const restoredTarget =
      restoreConceptState &&
      restoreHandled.current !== restoreConceptState.requestId;
    if (
      open &&
      !preserveSelectionOnOpen &&
      !restoredTarget &&
      !explicitTarget &&
      (checksRequested || workspaceRequested || !lastEntry?.open) &&
      initialStoryId &&
      initialStepRef
    ) {
      const domainStory = model?.domainStories?.find(
        ({ id }) => id === initialStoryId,
      );
      if (
        model &&
        !domainStory &&
        !model.stories.some(({ id }) => id === initialStoryId) &&
        !model.journeys.some(({ id }) => id === initialStoryId) &&
        !model.readStories.some(({ id }) => id === initialStoryId)
      )
        return;
      const domainStep = domainStory?.steps.find(
        ({ id }) => canonicalStepRef(initialStoryId, id) === initialStepRef,
      );
      const routeId =
        initialRouteId ??
        (domainStep && `route.${domainStep.operation}.${domainStep.entityRef}`);
      const stepTarget = {
        storyId: initialStoryId,
        stepRef: initialStepRef,
        routeId,
      };
      const mode = domainStory ? 'routes' : 'stories';
      setActiveStoryId(initialStoryId);
      setSelection({ routeId: routeId ?? null, stepRef: initialStepRef });
      setSelectedNegativeId(undefined);
      setFlowFilter('all');
      setFlowMode('routes');
      setCaseState({
        filter: 'all',
        selection: { storyId: initialStoryId, stepRef: initialStepRef },
        locateSelection: true,
      });
      setCompiledExpanded(true);
      setContractMode(mode);
      setContractViews((previous) => ({
        ...previous,
        [mode]: {
          storyId: initialStoryId,
          selection: stepTarget,
          requested: true,
          focus: !checksRequested,
        },
      }));
      contractPositions.current[mode] = 0;
      scrollPositions.current.openapi = 0;
      scrollPositions.current.bruno = 0;
    }
  }, [
    open,
    openTarget,
    checkRequest,
    initialStoryId,
    initialStepRef,
    initialRouteId,
    model,
    preserveSelectionOnOpen,
    restoreConceptState,
  ]);
  useLayoutEffect(() => {
    if (!open) return;
    if (
      restoreConceptState &&
      restoreHandled.current !== restoreConceptState.requestId
    ) {
      restoreHandled.current = restoreConceptState.requestId;
      targetHandled.current = openTarget;
      const { state } = restoreConceptState;
      setContractMode(state.mode);
      setContractViews(state.views);
      contractPositions.current = { ...state.listPositions };
      setChecksExpanded(state.checksExpanded);
      setActiveStoryId(state.acceptance.storyId);
      setSelection(state.acceptance.selection);
      setSelectedNegativeId(state.acceptance.negativeId);
      setFlowFilter(state.acceptance.filter);
      setFlowMode(state.acceptance.mode);
      setShowReads(state.acceptance.showReads);
      setCompiledExpanded(state.acceptance.compiledExpanded);
      setCaseState(state.acceptance.cases);
      if (state.tab !== tab) onTabChange(state.tab);
      setRestorePosition(restoreConceptState);
      return;
    }
    if (
      !openTarget ||
      targetHandled.current === openTarget ||
      (openTarget.requestId !== undefined &&
        targetHandled.current?.requestId === openTarget.requestId)
    )
      return;
    targetHandled.current = openTarget;
    setRestorePosition(undefined);
    setChecksExpanded(false);
    if (tab === 'bruno' && openTarget.storyId) {
      const { storyId, stepRef, routeId, caseId } = openTarget;
      setActiveStoryId(storyId);
      setSelection({ routeId: routeId ?? null, stepRef });
      setSelectedNegativeId(caseId);
      setCompiledExpanded(true);
      setCaseState({
        filter: caseId ? 'negative' : 'all',
        ...(stepRef && {
          selection: { storyId, stepRef, ...(caseId && { caseId }) },
          locateSelection: true,
        }),
      });
      scrollPositions.current.bruno = 0;
      if (scrollRoot.current) scrollRoot.current.scrollTop = 0;
      return;
    }
    if (
      openTarget.routeId !== undefined ||
      openTarget.storyId ||
      openTarget.stepRef ||
      openTarget.caseId ||
      openTarget.concept
    ) {
      const standaloneStory =
        model?.readStories.some(({ id }) => id === openTarget.storyId) ||
        model?.domainStories?.some(({ id }) => id === openTarget.storyId);
      const readStoryTarget = model?.readStories.some(
        ({ id }) => id === openTarget.storyId,
      );
      const mode = openTarget.caseId
        ? 'negative'
        : readStoryTarget
          ? 'stories'
          : (!standaloneStory && openTarget.stepRef) ||
              (openTarget.storyId && !openTarget.routeId)
            ? 'stories'
            : 'routes';
      setContractMode(mode);
      setContractViews((previous) => ({
        ...previous,
        [mode]: {
          storyId:
            mode === 'routes' && openTarget.concept
              ? undefined
              : openTarget.storyId,
          selection: openTarget,
          requested: true,
          focus:
            !!openTarget.routeId ||
            !!openTarget.stepRef ||
            !!openTarget.caseId ||
            !!openTarget.concept,
        },
      }));
      contractPositions.current[mode] = 0;
      scrollPositions.current.openapi = 0;
      if (tab === 'openapi' && scrollRoot.current)
        scrollRoot.current.scrollTop = 0;
    }
  }, [open, openTarget, tab, model, onTabChange, restoreConceptState]);
  const allowDebug = current && !pendingPersistence && !externalChange;
  const allowLocation = current && !externalChange;
  const receipts = allowDebug ? acceptanceReceipts : null;
  const viewConcept =
    allowLocation && onViewConcept
      ? (focusKey: string, ...args: Parameters<DeliveryConceptLookup>) => {
          onCaptureConceptState?.({
            tab,
            mode: contractMode,
            views: contractViews,
            listPositions: { ...contractPositions.current },
            position: captureConceptPosition(
              scrollRoot.current?.parentElement ?? null,
              focusKey,
            ),
            checksExpanded,
            acceptance: {
              storyId: activeStoryId,
              selection: { ...selection, focus: false },
              negativeId: selectedNegativeId,
              filter: flowFilter,
              mode: flowMode,
              showReads,
              compiledExpanded,
              cases: caseState,
            },
          });
          onViewConcept(...args);
        }
      : undefined;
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
  const preflight = {
    checking: checking ?? hub.loading,
    ready:
      current &&
      (checkCurrent ?? !checking) &&
      !externalChange &&
      !pendingPersistence,
    expanded: checksExpanded,
    onExpandedChange: setChecksExpanded,
    triggerRef: attachCheckButton,
    stories,
    onAcceptance: current
      ? (storyId: string) => {
          selectAcceptanceFlow(storyId);
          setCompiledExpanded(true);
          scrollPositions.current.bruno = 0;
          if (scrollRoot.current) scrollRoot.current.scrollTop = 0;
          openArtifact('bruno');
        }
      : undefined,
    error: checkError,
    context: checkContext,
    busy: busy || !allowDebug,
    onCheck: onCheck ?? (() => hub.refresh?.()),
    onRepairBlockers: allowDebug ? onRepairBlockers : undefined,
  };
  const revealEntity =
    current && !externalChange ? (onFocusEntity ?? onLocateEntity) : undefined;
  const locateEntity = onLocateEntity ?? onFocusEntity;
  const openArtifact = (key: DeliveryTab) => {
    setChecksExpanded(false);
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
    setCaseState({ filter: 'all' });
    setFlowFilter('all');
    setFlowMode('routes');
  };
  const contractActions = (
    <>
      <Dialog>
        <DialogTrigger asChild>
          <Button size="xs" variant="outline" disabled={!current}>
            查看 JSON
          </Button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[85vh] w-[min(90vw,65rem)] max-w-none flex-col">
          <DialogTitle>完整 OpenAPI JSON</DialogTitle>
          <DialogDescription>当前模型的只读 OpenAPI 3.1 契约</DialogDescription>
          <pre
            tabIndex={0}
            className="min-h-0 overflow-auto rounded-md bg-muted p-3 text-xs"
          >
            <code>{analysis && JSON.stringify(analysis.openapi, null, 2)}</code>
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
  );
  return (
    <DeliverySurface {...{ open, onOpenChange, onCloseAutoFocus }}>
      <Tabs
        aria-label="交付中枢"
        activationMode="manual"
        value={tab}
        onValueChange={(key) => {
          if (key !== 'openapi' && key !== 'diff' && key !== 'bruno') return;
          setSelection((value) =>
            value.focus ? { ...value, focus: false } : value,
          );
          openArtifact(key);
        }}
        className="@container/delivery-main flex min-h-0 flex-1 flex-col gap-0"
      >
        <header className="shrink-0">
          <SheetTitle className="flex h-[52px] items-center border-b border-border px-5 text-[17px] font-semibold">
            交付中心
          </SheetTitle>
          <div className="flex min-h-12 flex-wrap items-center gap-x-5 gap-y-1 px-3 @lg/delivery-main:px-5">
            {returnAction && (
              <Button
                size="xs"
                type="button"
                variant="ghost"
                onClick={returnAction.run}
              >
                {returnAction.label}
              </Button>
            )}
            <TabsList
              aria-label="交付视图"
              variant="underline"
              className="h-12 max-w-full gap-3 overflow-x-auto border-b-0 @lg/delivery-main:gap-5"
              onClick={() => setChecksExpanded(false)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ')
                  setChecksExpanded(false);
              }}
            >
              <TabsTrigger
                className="h-12 shrink-0 px-0 text-xs @lg/delivery-main:text-sm"
                value="openapi"
              >
                OpenAPI 3.1 契约
              </TabsTrigger>
              <TabsTrigger
                className="h-12 shrink-0 px-0 text-xs @lg/delivery-main:text-sm"
                value="diff"
              >
                会话变更
              </TabsTrigger>
              <TabsTrigger
                className="h-12 shrink-0 px-0 text-xs @lg/delivery-main:text-sm"
                value="bruno"
              >
                Bruno 黑盒验收
              </TabsTrigger>
            </TabsList>
            {sync?.kind === 'synced' && sync.development && (
              <DevelopmentProducts
                publication={sync.development}
                current={allowDebug}
              />
            )}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  size="xs"
                  variant={current ? 'ghost' : 'outline'}
                  aria-label={`交付状态，${status}`}
                  className={cn(
                    'ms-auto px-0 text-xs text-muted-foreground tabular-nums',
                    !current &&
                      'border-warning-border bg-warning-subtle text-warning hover:border-warning hover:bg-warning-subtle aria-expanded:border-warning',
                  )}
                >
                  <span role="status">
                    {status}
                    {allowDebug && sync?.kind === 'synced'
                      ? ' · 契约已同步'
                      : ''}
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
        </header>
        <div
          ref={attachScrollRoot}
          onScroll={(event) =>
            (scrollPositions.current[view] = event.currentTarget.scrollTop)
          }
          className="min-h-0 flex-1 scroll-pb-16 overflow-y-auto overscroll-contain"
          data-delivery-scroll
          data-concept-scroll="delivery"
        >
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
          {hub.error && (
            <div className="flex items-start gap-3 bg-destructive-subtle px-4 py-2 text-xs text-destructive">
              <p role="alert" className="whitespace-pre-wrap">
                {hub.error}
              </p>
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
          <TabsContent value="openapi" hidden={tab !== 'openapi'}>
            {!analysis && tab === 'openapi' && (
              <div className="flex items-center justify-end gap-2 border-b border-border px-5 py-2">
                {contractActions}
              </div>
            )}
            {analysis && (
              <StoryGapRadar
                mode={contractMode}
                onMode={setContractMode}
                view={contractViews[contractMode] ?? {}}
                onView={setContractView}
                onNavigate={browse}
                listPositions={contractPositions.current}
                session={hub.session}
                implementationContext={hub.implementationContext}
                onGenerate={onGenerateStory}
                openDocumentation={
                  allowLocation ? openDocumentation : undefined
                }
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
                  setCaseState({
                    filter: target?.caseId
                      ? 'negative'
                      : target?.stepRef
                        ? 'positive'
                        : 'all',
                    ...(target?.stepRef && {
                      selection: {
                        storyId: id,
                        stepRef: target.stepRef,
                        ...(target.caseId && { caseId: target.caseId }),
                      },
                      locateSelection: true,
                    }),
                  });
                  openArtifact('bruno');
                }}
                onLocateStory={allowLocation ? onLocateStory : undefined}
                onFocusEntity={revealEntity}
                onViewConcept={viewConcept}
                onDebugStep={
                  onDebugStep &&
                  ((id, intent) => onDebugStep(id, intent, 'openapi'))
                }
                acceptanceReceipts={receipts}
                actions={tab === 'openapi' ? contractActions : undefined}
              />
            )}
          </TabsContent>
          <TabsContent value="diff" hidden={tab !== 'diff'}>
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
                contractBaseline={hub.contractBaseline}
                heading={<h2 className="font-semibold">会话增量变更</h2>}
              />
            )}
          </TabsContent>
          <TabsContent value="bruno" hidden={tab !== 'bruno'}>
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
                  visible={tab === 'bruno' && open && !checksExpanded}
                  scenarioAction={
                    allowDebug
                      ? renderScenarioAction?.(activeStoryId)
                      : undefined
                  }
                  analysis={analysis}
                  storyId={activeStoryId}
                  standaloneTitle={standalone?.title}
                  document={model}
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
                  <details
                    data-concept-details="flow-review"
                    className="mx-5 border-t border-border py-3"
                  >
                    <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
                      流程与接口详情
                    </summary>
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
                          locateSelection: true,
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
                      onSelectRoute={(
                        routeId,
                        stepRef,
                        focus,
                        storyId = activeStoryId,
                      ) => {
                        setSelection({ routeId, stepRef, focus });
                        if (storyId && stepRef) {
                          setCaseState({
                            filter: 'all',
                            selection: { storyId, stepRef },
                          });
                        }
                      }}
                      stale={!current}
                      onFocusEntity={revealEntity}
                      onViewConcept={viewConcept}
                      document={model}
                    />
                  </details>
                )}
              </>
            )}
          </TabsContent>
        </div>
      </Tabs>
    </DeliverySurface>
  );
}
