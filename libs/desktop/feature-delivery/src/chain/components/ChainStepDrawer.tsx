import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Badge,
  Button,
  Kbd,
  SheetTitle,
  httpMethodStyle,
  SelectField,
  SelectItem,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@evidence/desktop-ui-kit';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { ChainSession } from '../state/useChainSession';
import type { ActiveChainTarget } from '../state/chainPlan';
import type { BusinessStoryProjection } from '@evidence/model-core';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import type { AggregateStory } from '@evidence/schema';
import { indexDeliveryOccurrences } from '@evidence/acceptance-compiler';
import { uniqueMatch } from '@evidence/model-core';
import { resolveDeliveryStepDebug } from '../../model/acceptanceCases';
import {
  NegativeCasesTable,
  type NegativeCasesView,
} from './NegativeCasesTable';
import {
  activeCommandLayer,
  commandEditor,
  commandKeys,
  commandLocalNavigation,
  useCommandHotkeys,
} from '@evidence/desktop-ui-kit';
import { ChainAddressBar } from './ChainAddressBar';
import { ChainContextBar } from './ChainContextBar';
import { ChainTargetSwitch } from './ChainTargetSwitch';
import {
  ChainReadinessNotice,
  type ChainGuidance,
} from './ChainReadinessNotice';
import { activeChainStepOf } from '../state/activeChainStep';
import type { ChainStep, EntityLabel } from './ChainRailContent';
import { ChainRequestPane, type RequestTab } from './ChainRequestPane';
import { ChainStepSample } from './ChainStepSample';
import { stepsThrough } from '../state/stepsThrough';
import type { ChainRunReport } from '../state/useChainSession';
import { ChainResponseDock } from './ChainResponseDock';
import { ChainIoSplit } from './ChainIoSplit';
import {
  captureConceptPosition,
  conceptFocusKey,
  isModeledContractField,
  restoreConceptPosition,
  type ConceptSurfacePosition,
  type DeliveryConceptLookup,
} from '../../model/conceptNavigation';

export interface ChainGlossaryPreview {
  flowId: string;
  target: ActiveChainTarget;
  routeId: string;
  revision: number;
}

export interface ChainConceptState {
  flowId: string;
  stepKey: string;
  sequence: number;
  mode: ChainStepOpenIntent['mode'];
  revision: number;
  requestTab: RequestTab;
  responseTab?: string;
  negativeCases?: NegativeCasesView;
  position: ConceptSurfacePosition;
}

const modeTrigger =
  'h-9 shrink-0 whitespace-nowrap rounded-none px-1 text-xs data-[state=active]:font-semibold';

function ForwardPane({
  chain,
  step,
  entityLabel,
  localSimulation,
  report,
  onRetry,
  onDiagnostics,
  capturePaths,
  onViewSample,
  requestTab,
  onRequestTabChange,
  responseTab,
  onResponseTabChange,
  conceptFields,
}: {
  chain: ChainSession;
  step: ChainStep;
  entityLabel: EntityLabel;
  localSimulation?: boolean;
  report?: ChainRunReport;
  onRetry?: () => void;
  onDiagnostics?: (ref: string) => void;
  capturePaths?: Readonly<Record<string, string>>;
  onViewSample?: () => void;
  requestTab: RequestTab;
  onRequestTabChange: (tab: RequestTab) => void;
  responseTab?: string;
  onResponseTabChange: (tab: string) => void;
  conceptFields?: React.ReactNode;
}) {
  return (
    <>
      <ChainAddressBar
        chain={chain}
        step={step}
        entityLabel={entityLabel}
        onIdentity={() => onRequestTabChange('identity')}
      />
      <ChainIoSplit
        request={
          <ChainRequestPane
            chain={chain}
            step={step}
            entityLabel={entityLabel}
            tab={requestTab}
            onTabChange={onRequestTabChange}
            conceptFields={conceptFields}
          />
        }
        response={
          <ChainResponseDock
            receipt={step.receipt}
            busy={chain.busy}
            localSimulation={localSimulation}
            onViewSample={onViewSample}
            report={report}
            onLocate={chain.focusStep}
            capturePaths={capturePaths}
            selectedTab={responseTab}
            onTabChange={onResponseTabChange}
            onCapture={() => chain.focusStep(step.ref, step.entityId)}
            onRetry={onRetry}
            onDiagnostics={onDiagnostics}
          />
        }
      />
    </>
  );
}

export function ChainStepDrawer({
  chain,
  analysis,
  flowId: liveFlowId,
  chooseFlow,
  target: liveTarget,
  targets: liveTargets = [],
  selectStep,
  domain,
  domainStory,
  stale,
  projection,
  entityLabel,
  onGenerateScenario,
  onRehearsalPrefix,
  onOpenCentralContract,
  onDiagnostics,
  returnAction,
  onViewConcept,
  hasConceptAttribute,
  onCaptureConceptState,
  restoreConceptState,
  glossaryPreview,
  deliveryError,
  opening,
  openingVersion,
  mode: liveMode,
  onModeChange,
  revision,
  canRetryAcrossRevisions,
  report,
}: {
  chain: ChainSession;
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  chooseFlow: (id: string) => void;
  target?: ActiveChainTarget;
  targets?: readonly ActiveChainTarget[];
  selectStep: (flowId: string, stepRef: string) => void;
  domain?: boolean;
  domainStory?: AggregateStory;
  stale: boolean;
  projection?: Pick<
    BusinessStoryProjection,
    'flowId' | 'prefixProgress' | 'gapSlots'
  >;
  entityLabel: EntityLabel;
  onGenerateScenario?: ChainGuidance['onGenerateScenario'];
  onRehearsalPrefix?: ChainGuidance['onRehearsalPrefix'];
  onOpenCentralContract?: () => void;
  onDiagnostics?: (ref: string) => void;
  returnAction?: { label: string; run: () => void };
  onViewConcept?: DeliveryConceptLookup;
  hasConceptAttribute?: (entityId: string, attribute: string) => boolean;
  onCaptureConceptState?: (state: ChainConceptState) => void;
  restoreConceptState?: { requestId: number; state: ChainConceptState };
  glossaryPreview?: ChainGlossaryPreview;
  deliveryError?: string | null;
  opening?: ChainStepOpenIntent;
  openingVersion?: number;
  mode: ChainStepOpenIntent['mode'];
  onModeChange: (mode: ChainStepOpenIntent['mode']) => void;
  revision: number;
  canRetryAcrossRevisions: boolean;
  report?: ChainRunReport;
}) {
  const flowId = glossaryPreview?.flowId ?? liveFlowId;
  const target = glossaryPreview?.target ?? liveTarget;
  const targets = glossaryPreview ? [] : liveTargets;
  const mode = glossaryPreview ? 'sample' : liveMode;
  const root = useRef<HTMLElement>(null);
  const restoreHandled = useRef<number>(undefined);
  const [requestView, setRequestView] = useState<{
    owner: string;
    tab: RequestTab;
  }>();
  const requestOwner = JSON.stringify([flowId, chain.resetVersion]);
  const stopId = report?.stop?.reveal ? report.id : undefined;
  const [responseView, setResponseView] = useState<{
    owner: string;
    stopId?: string;
    tab?: string;
  }>();
  const [negativeView, setNegativeView] = useState<{
    owner: string;
    view: NegativeCasesView;
  }>();
  const negativeOwner = JSON.stringify([
    requestOwner,
    target?.ref,
    target?.sequence,
    openingVersion,
    chain.target,
  ]);
  const initialCaseId =
    opening?.mode === 'negative' && opening.stepRef === target?.ref
      ? opening.caseId
      : undefined;
  const defaultNegativeView: NegativeCasesView = {
    filter: 'all',
    expandedIds: initialCaseId ? [initialCaseId] : [],
  };
  const restoration = restoreConceptState?.state;
  const restoring =
    !glossaryPreview &&
    restoration &&
    restoration.flowId === flowId &&
    restoration.stepKey === target?.ref &&
    restoration.sequence === target.sequence &&
    restoration.mode === mode &&
    restoration.revision === revision;
  const requestTab =
    restoring && restoreHandled.current !== restoreConceptState?.requestId
      ? restoration.requestTab
      : requestView?.owner === requestOwner
        ? requestView.tab
        : 'body';
  const responseTab =
    restoring && restoreHandled.current !== restoreConceptState?.requestId
      ? restoration.responseTab
      : responseView?.owner === requestOwner &&
          (!stopId || responseView.stopId === stopId)
        ? responseView.tab
        : undefined;
  const negativeCases =
    restoring && restoreHandled.current !== restoreConceptState?.requestId
      ? (restoration.negativeCases ?? defaultNegativeView)
      : negativeView?.owner === negativeOwner
        ? negativeView.view
        : defaultNegativeView;
  useLayoutEffect(() => {
    if (
      !root.current ||
      !restoring ||
      !restoreConceptState ||
      restoreHandled.current === restoreConceptState.requestId ||
      stale ||
      analysis?.revision !== revision
    )
      return;
    restoreHandled.current = restoreConceptState.requestId;
    setRequestView({
      owner: requestOwner,
      tab: restoreConceptState.state.requestTab,
    });
    setResponseView({
      owner: requestOwner,
      stopId,
      tab: restoreConceptState.state.responseTab,
    });
    if (restoreConceptState.state.negativeCases) {
      setNegativeView({
        owner: negativeOwner,
        view: restoreConceptState.state.negativeCases,
      });
    }
    restoreConceptPosition(root.current, restoreConceptState.state.position);
  }, [
    analysis?.revision,
    requestOwner,
    negativeOwner,
    stopId,
    restoreConceptState,
    restoring,
    revision,
    stale,
  ]);
  const {
    step,
    targetKey,
    readinessKind,
    progress,
    atOrBeyondFrontier,
    frontierGaps,
    previousReadyStep,
  } = activeChainStepOf({
    analysis,
    flowId,
    target,
    domain,
    stale,
    projection,
    snapshot: chain.snapshot,
  });
  const prefixLabel =
    progress && `已编译 ${progress.compiledCount} / ${progress.totalCount} 步`;
  const status =
    readinessKind === 'structural_only'
      ? '自动推导流程 · 尚无验收故事'
      : readinessKind === 'uncompiled_story'
        ? (prefixLabel ?? '尚无可执行验收前缀')
        : readinessKind === 'beyond_frontier' && atOrBeyondFrontier
          ? `${prefixLabel}，当前步骤位于验收前沿之后`
          : undefined;
  const cases =
    step && analysis && flowId && !stale
      ? step.caseIds.flatMap((caseId) => {
          const target = resolveDeliveryStepDebug(
            analysis,
            revision,
            flowId,
            {
              mode: 'negative',
              stepRef: step.ref,
              routeId: step.routeId,
              caseId,
            },
            domainStory ? [domainStory] : undefined,
          );
          return target?.negativeCase ? [target.negativeCase] : [];
        })
      : [];
  const occurrences = analysis && indexDeliveryOccurrences(analysis);
  const binding =
    flowId && target
      ? occurrences?.storyCall(flowId, target.ref)?.step
      : undefined;
  const sample =
    analysis && flowId && target && !stale
      ? resolveDeliveryStepDebug(
          analysis,
          revision,
          flowId,
          {
            mode: 'sample',
            stepRef: target.ref,
            sequence: target.sequence,
            routeId: glossaryPreview?.routeId,
          },
          domainStory ? [domainStory] : undefined,
        )
      : undefined;
  const sampleEntity = sample?.domain?.entityRef ?? binding?.workObjectRef;
  const routeId =
    target?.entityId === sampleEntity ? sample?.intent.routeId : undefined;
  const compiled =
    flowId && target && occurrences
      ? uniqueMatch(occurrences.compiledSteps.get(flowId)?.get(target.ref))
      : undefined;
  // Use the authored binding or the exact active compiled domain request for lookup.
  const lookupRouteId =
    domain && compiled?.occurrence?.routeId !== routeId ? undefined : routeId;
  const lookupRoute = lookupRouteId && occurrences?.routes.get(lookupRouteId);
  const executionContext =
    step && occurrences?.routes.get(step.routeId)?.contextRef;
  const localSimulation =
    chain.target.mode === 'stub'
      ? true
      : executionContext
        ? chain.target.stubMap?.[executionContext] === null
        : undefined;
  const viewConcept =
    onViewConcept &&
    !glossaryPreview &&
    flowId &&
    target &&
    lookupRoute &&
    !stale &&
    !deliveryError &&
    analysis?.revision === revision
      ? (focusKey: string, entityId: string, attribute?: string) => {
          onCaptureConceptState?.({
            flowId,
            stepKey: target.ref,
            sequence: target.sequence,
            mode,
            revision,
            requestTab,
            responseTab,
            negativeCases: mode === 'negative' ? negativeCases : undefined,
            position: captureConceptPosition(root.current, focusKey),
          });
          onViewConcept(entityId, attribute, { flowId, stepKey: target.ref });
        }
      : undefined;
  const objectFocusKey = target && conceptFocusKey('chain', target.entityId);
  const fieldLookup =
    lookupRoute && viewConcept && hasConceptAttribute
      ? (name: string) => {
          if (
            !hasConceptAttribute(lookupRoute.entityRef, name) ||
            !isModeledContractField(lookupRoute, name)
          )
            return null;
          const focusKey = conceptFocusKey(
            'chain-request',
            lookupRoute.entityRef,
            name,
          );
          return (
            <Button
              key={name}
              type="button"
              variant="ghost"
              size="xs"
              aria-label={`词典：${name}`}
              data-concept-focus={focusKey}
              onClick={() => viewConcept(focusKey, lookupRoute.entityRef, name)}
            >
              {name} · 词典
            </Button>
          );
        }
      : undefined;
  const liveFields =
    step &&
    lookupRoute &&
    step.routeId === lookupRoute.id &&
    step.inputs &&
    fieldLookup
      ? lookupRoute.fields
          .filter(({ name }) => Object.hasOwn(step.inputs!, name))
          .map(({ name }) => fieldLookup(name))
      : undefined;
  const index = targets.findIndex(({ ref }) => ref === target?.ref);
  const starting = chain.busy && !chain.snapshot && !chain.error;
  const originalTarget = report?.rows.find(
    ({ ref }) => ref === report.targetRef,
  );
  const currentTarget =
    report && chain.snapshot?.flowId === report.flowId
      ? chain.snapshot.steps.find(({ ref }) => ref === report.targetRef)
      : undefined;
  const retry =
    report?.stop &&
    !report.stop.resultUnknown &&
    !chain.busy &&
    (report.revision === revision || canRetryAcrossRevisions) &&
    originalTarget &&
    currentTarget?.entityId === originalTarget.entityId &&
    currentTarget.method === originalTarget.method &&
    currentTarget.path === originalTarget.path
      ? () => chain.runTo(originalTarget.ref)
      : undefined;
  const guidance = {
    progress,
    atOrBeyondFrontier,
    frontierGaps,
    previousReadyStep,
    onJumpToStep: (sequence: number) => {
      const step = targets.find((item) => item.sequence === sequence);
      if (flowId && step) selectStep(flowId, step.ref);
    },
    onRehearsalPrefix,
    onGenerateScenario,
  };
  useCommandHotkeys(
    step && mode === 'positive' && !chain.busy
      ? [
          {
            keys: commandKeys.runChainStep,
            run: (event) => {
              const target =
                event.target instanceof Element ? event.target : null;
              if (
                !target ||
                activeCommandLayer(target) ||
                target.closest(`${commandEditor}, ${commandLocalNavigation}`)
              )
                return;
              event.preventDefault();
              chain.runTo(step.ref);
            },
          },
        ]
      : [],
    root,
  );

  return (
    <section
      ref={root}
      aria-label="链式联调"
      className="flex min-h-0 min-w-0 flex-1 flex-col text-xs"
    >
      <header className="flex min-h-[46px] shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-2 pr-12">
        {returnAction && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="shrink-0 font-semibold text-primary"
            onClick={returnAction.run}
          >
            <ChevronLeft aria-hidden="true" data-icon="inline-start" />
            {returnAction.label}
          </Button>
        )}
        <SheetTitle className="shrink-0 text-sm font-semibold">
          链式联调
        </SheetTitle>
        {!glossaryPreview && (
          <>
            <ChainTargetSwitch chain={chain} />
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="ml-auto shrink-0 font-semibold text-primary"
              title="重置会话（不会回滚真实后端数据）"
              disabled={!chain.canReset}
              onClick={chain.reset}
            >
              重置会话
            </Button>
          </>
        )}
      </header>
      <Tabs
        data-concept-scroll="chain"
        value={mode}
        onValueChange={(value) => {
          if (value === 'positive' || value === 'negative') onModeChange(value);
        }}
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-[15px] py-3"
      >
        {!glossaryPreview && (
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <ChainContextBar
              flows={domain ? undefined : analysis?.storyFlows}
              readiness={analysis?.storyReadiness}
              flowId={flowId}
              chooseFlow={chooseFlow}
            />
            {!!targets.length && (
              <SelectField
                aria-label="联调步骤"
                value={index < 0 ? '' : target?.ref}
                className="h-control-md min-w-24 flex-[1.25] border-border shadow-xs"
                onValueChange={(stepRef) => {
                  if (flowId) selectStep(flowId, stepRef);
                }}
              >
                {targets.map((item, position) => (
                  <SelectItem key={item.ref} value={item.ref}>
                    {String(position + 1).padStart(2, '0')} ·{' '}
                    {entityLabel(item.entityId)}
                  </SelectItem>
                ))}
              </SelectField>
            )}
            {viewConcept && target && objectFocusKey && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={`词典：${entityLabel(target.entityId)}`}
                data-concept-focus={objectFocusKey}
                onClick={() => viewConcept(objectFocusKey, target.entityId)}
              >
                词典
              </Button>
            )}
            {onOpenCentralContract && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="ml-auto shrink-0 font-semibold text-primary"
                onClick={onOpenCentralContract}
              >
                查看中央契约 ↗
              </Button>
            )}
          </div>
        )}
        {!glossaryPreview && (
          <div className="flex shrink-0 items-center gap-2.5 overflow-x-auto border-b border-border">
            <Button
              type="button"
              variant="ghost"
              aria-pressed={mode === 'sample'}
              data-concept-fallback={mode === 'sample' ? '' : undefined}
              className="h-9 shrink-0 rounded-none border-b-2 border-transparent px-1 text-xs text-muted-foreground aria-pressed:border-primary aria-pressed:font-semibold aria-pressed:text-primary"
              disabled={!routeId && mode !== 'sample'}
              onClick={() => onModeChange('sample')}
            >
              请求与响应
            </Button>
            <TabsList
              variant="underline"
              aria-label="联调用例"
              className="gap-2.5 border-0"
            >
              <TabsTrigger
                value="positive"
                className={modeTrigger}
                data-concept-fallback={mode === 'positive' ? '' : undefined}
              >
                正向联调
              </TabsTrigger>
              <TabsTrigger
                value="negative"
                className={modeTrigger}
                data-concept-fallback={mode === 'negative' ? '' : undefined}
              >
                负向用例{step ? ` (${cases.length})` : ''}
              </TabsTrigger>
            </TabsList>
          </div>
        )}
        {mode !== 'sample' &&
          (chain.error ||
            deliveryError ||
            chain.report?.stop?.kind === 'error') && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(chain.error || deliveryError) && (
                <p role="alert" className="wrap-anywhere text-destructive">
                  {chain.error || deliveryError}
                </p>
              )}
              {(chain.error || chain.report?.stop?.kind === 'error') && (
                <Button
                  size="xs"
                  variant="outline"
                  disabled={chain.busy}
                  onClick={chain.reconnect}
                >
                  重新连接
                </Button>
              )}
            </div>
          )}
        {mode !== 'sample' && starting && (
          <p role="status" className="text-muted-foreground">
            正在启动联调会话…
          </p>
        )}
        {mode !== 'sample' && analysis && status && (
          <p
            role="status"
            className="shrink-0 rounded-md bg-surface px-2 py-1.5 text-muted-foreground"
          >
            {status}
          </p>
        )}
        {mode !== 'sample' && chain.target.mode === 'backend' && (
          <p className="wrap-anywhere text-warning">
            实际目标 {chain.target.baseUrl}（含已配置的上下文映射）。
            {step &&
              (mode === 'positive'
                ? `本次最多涉及 ${stepsThrough(
                    chain.snapshot?.steps ?? [],
                    step.ref,
                  )
                    .map(({ method, path }) => `${method} ${path}`)
                    .join(' → ')}。`
                : `反例将独立重放 ${step.method} ${step.path} 所需的前置请求。`)}
            运行与重跑可能写入测试后端。切换环境或重置不会回滚。
          </p>
        )}
        {mode !== 'sample' && starting ? null : mode === 'sample' ? (
          glossaryPreview &&
          (stale ||
            glossaryPreview.revision !== revision ||
            analysis?.revision !== revision ||
            !routeId) ? (
            <p role="status">此联调来源已失效，请返回概念词典。</p>
          ) : target && routeId ? (
            <ChainStepSample
              target={{
                mode: 'sample',
                stepRef: target.ref,
                sequence: target.sequence,
                routeId,
              }}
              revision={revision}
              flowId={flowId}
              analysis={analysis}
              renderRequestFieldConcept={
                routeId === lookupRouteId ? fieldLookup : undefined
              }
              onOpenPositive={
                glossaryPreview ? undefined : () => onModeChange('positive')
              }
            />
          ) : (
            <div className="min-h-0 flex-1 overflow-auto">
              <p role="status">此步暂无可用契约示例。</p>
              {!glossaryPreview && (
                <Button size="xs" onClick={() => onModeChange('positive')}>
                  正向联调
                </Button>
              )}
            </div>
          )
        ) : (
          <>
            <TabsContent
              value="positive"
              className="flex min-w-0 flex-1 flex-col gap-2.5"
            >
              {step ? (
                <ForwardPane
                  key={JSON.stringify([flowId, chain.resetVersion])}
                  chain={chain}
                  step={step}
                  entityLabel={entityLabel}
                  localSimulation={localSimulation}
                  report={report}
                  capturePaths={compiled?.captures}
                  requestTab={requestTab}
                  onRequestTabChange={(tab) =>
                    setRequestView({ owner: requestOwner, tab })
                  }
                  responseTab={responseTab}
                  onResponseTabChange={(tab) =>
                    setResponseView({ owner: requestOwner, stopId, tab })
                  }
                  conceptFields={liveFields}
                  onRetry={retry}
                  onDiagnostics={onDiagnostics}
                  onViewSample={
                    routeId ? () => onModeChange('sample') : undefined
                  }
                />
              ) : (
                <div className="min-h-0 flex-1 overflow-y-auto">
                  {analysis ? (
                    <ChainReadinessNotice
                      kind={readinessKind}
                      flowId={flowId}
                      hasStories={analysis.storyFlows.length > 0}
                      guidance={guidance}
                    />
                  ) : (
                    <p className="text-muted-foreground">
                      等待当前模型的交付预览…
                    </p>
                  )}
                  {report && (
                    <ChainResponseDock
                      report={report}
                      fill={false}
                      onLocate={chain.focusStep}
                      onDiagnostics={onDiagnostics}
                    />
                  )}
                </div>
              )}
            </TabsContent>
            <TabsContent
              value="negative"
              className="flex min-w-0 flex-1 flex-col gap-2.5"
            >
              {step ? (
                <>
                  <div className="flex min-h-9 items-center gap-2 rounded-md border border-border bg-background px-2.5">
                    <Badge style={httpMethodStyle(step.method)}>
                      {step.method}
                    </Badge>
                    <code className="wrap-anywhere">{step.path}</code>
                  </div>
                  <NegativeCasesTable
                    key={JSON.stringify([
                      flowId,
                      targetKey,
                      openingVersion,
                      chain.resetVersion,
                      chain.target,
                    ])}
                    cases={cases}
                    view={negativeCases}
                    onViewChange={(update) =>
                      setNegativeView((previous) => ({
                        owner: negativeOwner,
                        view:
                          typeof update === 'function'
                            ? update(
                                previous?.owner === negativeOwner
                                  ? previous.view
                                  : negativeCases,
                              )
                            : update,
                      }))
                    }
                    receipts={chain.snapshot?.caseReceipts}
                    busy={chain.busy}
                    onRun={(ids, onResult) =>
                      chain.invoke(
                        ids.map((caseId) => ({ stepRef: step.ref, caseId })),
                        ({ caseId }, receipt) => {
                          if (caseId) onResult(caseId, receipt);
                        },
                      )
                    }
                    renderReceipt={(receipt) => (
                      <ChainResponseDock
                        receipt={receipt}
                        fill={false}
                        localSimulation={
                          chain.target.mode === 'stub' ||
                          cases.some(
                            (item) =>
                              item.id === receipt.flow &&
                              item.occurrence?.occurrenceId === receipt.name,
                          )
                            ? localSimulation
                            : undefined
                        }
                      />
                    )}
                  />
                </>
              ) : (
                <p className="text-muted-foreground">
                  当前步骤暂无可运行的负向用例。
                </p>
              )}
            </TabsContent>
          </>
        )}
      </Tabs>
      {!glossaryPreview && (
        <footer className="flex min-h-[43px] shrink-0 flex-wrap items-center gap-x-2 border-t border-border px-[14px] py-1 text-muted-foreground">
          {mode === 'positive' && (
            <span className="flex items-center gap-1">
              <Kbd>⌘ / Ctrl + Enter</Kbd> 运行至此
            </span>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-muted-foreground"
            disabled={index <= 0}
            onClick={() => {
              const previous = targets[index - 1];
              if (flowId && previous) selectStep(flowId, previous.ref);
            }}
          >
            <ChevronLeft aria-hidden="true" /> 上一步
          </Button>
          <span aria-live="polite" className="tabular-nums">
            {index < 0 ? '未选择步骤' : `${index + 1} / ${targets.length}`}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="text-muted-foreground"
            disabled={index < 0 || index >= targets.length - 1}
            onClick={() => {
              const next = targets[index + 1];
              if (flowId && next) selectStep(flowId, next.ref);
            }}
          >
            下一步 <ChevronRight aria-hidden="true" />
          </Button>
        </footer>
      )}
    </section>
  );
}
