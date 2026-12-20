import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type KeyboardEvent,
} from 'react';
import {
  Button,
  SelectField,
  SelectItem,
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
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
import { NegativeCasesTable } from './NegativeCasesTable';
import { ChainAddressBar } from './ChainAddressBar';
import { ChainContextBar } from './ChainContextBar';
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

const paneMinPx = 120;
const handlePx = 3;

function ForwardPane({
  chain,
  step,
  entityLabel,
  report,
  onRetry,
  onDiagnostics,
  capturePaths,
}: {
  chain: ChainSession;
  step: ChainStep;
  entityLabel: EntityLabel;
  report?: ChainRunReport;
  onRetry?: () => void;
  onDiagnostics?: (ref: string) => void;
  capturePaths?: Readonly<Record<string, string>>;
}) {
  const [requestTab, setRequestTab] = useState<RequestTab>('body');
  const [ratio, setRatio] = useState(45);
  const group = useRef<ComponentRef<typeof ResizablePanelGroup>>(null);
  const split = useRef<HTMLDivElement>(null);
  const [minSize, setMinSize] = useState(0);
  useLayoutEffect(() => {
    const element = split.current;
    if (!element) return;
    // The panel primitive takes percentages, but its content needs a pixel floor.
    const measure = () => {
      const height = element.clientHeight - handlePx;
      if (height > 0) setMinSize(Math.min(50, (paneMinPx / height) * 100));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <ChainAddressBar
        chain={chain}
        step={step}
        entityLabel={entityLabel}
        onIdentity={() => setRequestTab('identity')}
      />
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <div
          ref={split}
          className="h-full min-w-0 overflow-hidden rounded-md border border-border"
          style={{ minHeight: 2 * paneMinPx + handlePx + 2 }}
        >
          <ResizablePanelGroup
            ref={group}
            onLayout={([request]) => setRatio(request ?? 45)}
            direction="vertical"
            autoSaveId="evidence-chain-debug-vertical-v1"
          >
            <ResizablePanel
              id="chain-request"
              order={1}
              defaultSize={45}
              minSize={minSize}
            >
              <ChainRequestPane
                chain={chain}
                step={step}
                entityLabel={entityLabel}
                tab={requestTab}
                onTabChange={setRequestTab}
              />
            </ResizablePanel>
            <ResizableHandle
              withHandle
              aria-label="调整请求和响应面板高度"
              aria-orientation="horizontal"
              aria-valuetext={`请求 ${Math.round(ratio)}%，响应 ${100 - Math.round(ratio)}%`}
              onDoubleClick={() => {
                const request = Math.max(minSize, Math.min(100 - minSize, 45));
                group.current?.setLayout([request, 100 - request]);
              }}
              style={{ height: handlePx }}
            />
            <ResizablePanel
              id="chain-response"
              order={2}
              defaultSize={55}
              minSize={minSize}
            >
              <ChainResponseDock
                receipt={step.receipt}
                busy={chain.busy}
                report={report}
                onLocate={chain.focusStep}
                capturePaths={capturePaths}
                onCapture={() => chain.focusStep(step.ref, step.entityId)}
                onRetry={onRetry}
                onDiagnostics={onDiagnostics}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    </>
  );
}

export function ChainStepDrawer({
  chain,
  analysis,
  flowId,
  chooseFlow,
  target,
  targets = [],
  selectStep,
  domain,
  stale,
  projection,
  entityLabel,
  onJumpToStep,
  onGenerateScenario,
  onRehearsalPrefix,
  onOpenCentralContract,
  onDiagnostics,
  deliveryError,
  opening,
  openingVersion,
  mode,
  onModeChange,
  revision,
  canRetry,
  report,
}: {
  chain: ChainSession;
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  chooseFlow: (id: string) => void;
  target?: ActiveChainTarget;
  targets?: readonly ActiveChainTarget[];
  selectStep: (target: ActiveChainTarget) => void;
  domain?: boolean;
  stale: boolean;
  projection?: Pick<
    BusinessStoryProjection,
    'flowId' | 'prefixProgress' | 'gapSlots'
  >;
  entityLabel: EntityLabel;
  onJumpToStep: ChainGuidance['onJumpToStep'];
  onGenerateScenario?: ChainGuidance['onGenerateScenario'];
  onRehearsalPrefix?: ChainGuidance['onRehearsalPrefix'];
  onOpenCentralContract?: () => void;
  onDiagnostics?: (ref: string) => void;
  deliveryError?: string | null;
  opening?: ChainStepOpenIntent;
  openingVersion?: number;
  mode: ChainStepOpenIntent['mode'];
  onModeChange: (mode: ChainStepOpenIntent['mode']) => void;
  revision: number;
  canRetry: boolean;
  report?: ChainRunReport;
}) {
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
    progress && `已就绪 ${progress.compiledCount} / ${progress.totalCount} 步`;
  const status =
    readinessKind === 'structural_only'
      ? '自动推导流程 · 尚无验收故事'
      : readinessKind === 'uncompiled_story'
        ? (prefixLabel ?? '尚无可执行验收前缀')
        : readinessKind === 'beyond_frontier' && atOrBeyondFrontier
          ? `${prefixLabel}，当前步骤位于验收前沿之后`
          : undefined;
  const cases =
    step && analysis
      ? Object.values(analysis.preview.negativeDefenses)
          .flatMap((items) => items ?? [])
          .filter(({ id }) => step.caseIds.includes(id))
      : [];
  const compiled = analysis?.acceptanceFlows
    ?.find(({ id }) => id === flowId)
    ?.steps.find(({ ref }) => ref === target?.ref);
  const routeId =
    analysis?.storyFlows
      .find(({ storyId }) => storyId === flowId)
      ?.steps.find(
        ({ ref, sequence }) =>
          ref === target?.ref && sequence === target.sequence,
      )?.routeId ??
    (compiled &&
      analysis?.candidateRoutes.find(
        ({ method, path }) =>
          method === compiled.method && path === compiled.path,
      )?.id) ??
    (target && opening?.stepRef === target.ref ? opening.routeId : undefined) ??
    step?.routeId;
  const index = targets.findIndex(
    ({ ref, sequence }) => ref === target?.ref && sequence === target.sequence,
  );
  const retry =
    report?.stop &&
    !chain.busy &&
    (report.revision === revision || canRetry) &&
    chain.snapshot?.steps.some(({ ref }) => ref === report.targetRef)
      ? () => chain.runTo(report.targetRef)
      : undefined;
  const guidance = {
    progress,
    atOrBeyondFrontier,
    frontierGaps,
    previousReadyStep,
    onJumpToStep,
    onRehearsalPrefix,
    onGenerateScenario,
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      !step ||
      mode !== 'positive' ||
      chain.busy ||
      event.defaultPrevented ||
      event.key !== 'Enter' ||
      !(event.metaKey || event.ctrlKey) ||
      event.altKey ||
      event.shiftKey ||
      event.repeat ||
      event.nativeEvent.isComposing ||
      event.nativeEvent.keyCode === 229 ||
      !(event.target instanceof Element) ||
      !event.currentTarget.contains(event.target) ||
      event.target.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="combobox"], [role="separator"], [role="listbox"], [role="menu"], [role="dialog"]:not([data-workbench-chain-debug])',
      )
    )
      return;
    event.preventDefault();
    chain.runTo(step.ref);
  };

  return (
    <section
      aria-label="链式联调"
      onKeyDown={onKeyDown}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-x-hidden p-3 text-xs"
    >
      <ChainContextBar
        chain={chain}
        flows={domain ? undefined : analysis?.storyFlows}
        readiness={analysis?.storyReadiness}
        flowId={flowId}
        chooseFlow={chooseFlow}
      />
      <div className="flex flex-wrap items-center gap-1.5">
        {!!targets.length && (
          <SelectField
            size="xs"
            aria-label="联调步骤"
            value={index < 0 ? '' : String(index)}
            className="min-w-0 flex-1"
            onValueChange={(value) => {
              const next = targets[Number(value)];
              if (next) selectStep(next);
            }}
          >
            {targets.map((item, position) => (
              <SelectItem key={item.sequence} value={String(position)}>
                {position + 1}. {entityLabel(item.entityId)}
              </SelectItem>
            ))}
          </SelectField>
        )}
        {onOpenCentralContract && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={onOpenCentralContract}
          >
            查看中央契约 ↗
          </Button>
        )}
        {mode !== 'sample' && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={!routeId}
            onClick={() => onModeChange('sample')}
          >
            契约示例
          </Button>
        )}
      </div>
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
      {mode !== 'sample' && chain.busy && !chain.snapshot && (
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
      {mode === 'sample' ? (
        target && routeId ? (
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
            onOpenPositive={() => onModeChange('positive')}
          />
        ) : (
          <div className="min-h-0 flex-1 overflow-auto">
            <p role="status">此步暂无可用契约示例。</p>
            <Button size="xs" onClick={() => onModeChange('positive')}>
              正向联调
            </Button>
          </div>
        )
      ) : (
        <Tabs
          value={mode}
          onValueChange={(value) => {
            if (value === 'positive' || value === 'negative')
              onModeChange(value);
          }}
          className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
        >
          <TabsList
            variant="underline"
            aria-label="联调用例"
            className="w-full overflow-x-auto"
          >
            <TabsTrigger value="positive">正向联调</TabsTrigger>
            <TabsTrigger value="negative">
              负向用例{step ? ` (${cases.length})` : ''}
            </TabsTrigger>
          </TabsList>
          <TabsContent
            value="positive"
            className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
          >
            {step ? (
              <ForwardPane
                key={JSON.stringify([flowId, chain.resetVersion])}
                chain={chain}
                step={step}
                entityLabel={entityLabel}
                report={report}
                capturePaths={compiled?.captures}
                onRetry={retry}
                onDiagnostics={onDiagnostics}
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
            className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto"
          >
            {step ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{step.method}</span>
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
                  initialCaseId={
                    opening?.mode === 'negative' && opening.stepRef === step.ref
                      ? opening.caseId
                      : undefined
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
                    <ChainResponseDock receipt={receipt} fill={false} />
                  )}
                />
              </>
            ) : (
              <p className="text-muted-foreground">
                当前步骤暂无可运行的负向用例。
              </p>
            )}
          </TabsContent>
        </Tabs>
      )}
      <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border pt-2">
        <Button
          size="xs"
          variant="outline"
          disabled={index <= 0}
          onClick={() => {
            const previous = targets[index - 1];
            if (previous) selectStep(previous);
          }}
        >
          上一步
        </Button>
        <span aria-live="polite" className="tabular-nums">
          {index < 0 ? '未选择步骤' : `${index + 1} / ${targets.length}`}
        </span>
        <Button
          size="xs"
          variant="outline"
          disabled={index < 0 || index >= targets.length - 1}
          onClick={() => {
            const next = targets[index + 1];
            if (next) selectStep(next);
          }}
        >
          下一步
        </Button>
        {mode === 'positive' && (
          <span className="ml-auto text-muted-foreground">
            ⌘ / Ctrl + Enter 运行 · Esc 关闭
          </span>
        )}
      </footer>
    </section>
  );
}
