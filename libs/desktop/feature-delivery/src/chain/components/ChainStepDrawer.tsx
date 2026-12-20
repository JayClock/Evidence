import { useState, type KeyboardEvent } from 'react';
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
import { NegativeCasesTable } from './NegativeCasesTable';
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

const modeTrigger =
  'h-9 shrink-0 whitespace-nowrap rounded-none px-1 text-xs data-[state=active]:font-semibold';

function ForwardPane({
  chain,
  step,
  entityLabel,
  report,
  onRetry,
  onDiagnostics,
  capturePaths,
  onViewSample,
}: {
  chain: ChainSession;
  step: ChainStep;
  entityLabel: EntityLabel;
  report?: ChainRunReport;
  onRetry?: () => void;
  onDiagnostics?: (ref: string) => void;
  capturePaths?: Readonly<Record<string, string>>;
  onViewSample?: () => void;
}) {
  const [requestTab, setRequestTab] = useState<RequestTab>('body');
  return (
    <>
      <ChainAddressBar
        chain={chain}
        step={step}
        entityLabel={entityLabel}
        onIdentity={() => setRequestTab('identity')}
      />
      <ChainIoSplit
        request={
          <ChainRequestPane
            chain={chain}
            step={step}
            entityLabel={entityLabel}
            tab={requestTab}
            onTabChange={setRequestTab}
          />
        }
        response={
          <ChainResponseDock
            receipt={step.receipt}
            busy={chain.busy}
            localSimulation={chain.target.mode === 'stub'}
            onViewSample={onViewSample}
            report={report}
            onLocate={chain.focusStep}
            capturePaths={capturePaths}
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
  returnAction,
  deliveryError,
  opening,
  openingVersion,
  mode,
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
  returnAction?: { label: string; run: () => void };
  deliveryError?: string | null;
  opening?: ChainStepOpenIntent;
  openingVersion?: number;
  mode: ChainStepOpenIntent['mode'];
  onModeChange: (mode: ChainStepOpenIntent['mode']) => void;
  revision: number;
  canRetryAcrossRevisions: boolean;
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
  const starting = chain.busy && !chain.snapshot;
  const originalTarget = report?.rows.find(
    ({ ref }) => ref === report.targetRef,
  );
  const currentTarget =
    report && chain.snapshot?.flowId === report.flowId
      ? chain.snapshot.steps.find(({ ref }) => ref === report.targetRef)
      : undefined;
  const retry =
    report?.stop &&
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
        <ChainTargetSwitch chain={chain} />
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="ml-auto shrink-0 font-semibold text-primary"
          title="重置会话（不会回滚真实后端数据）"
          disabled={!chain.snapshot || chain.busy}
          onClick={chain.reset}
        >
          重置会话
        </Button>
      </header>
      <Tabs
        value={mode}
        onValueChange={(value) => {
          if (value === 'positive' || value === 'negative') onModeChange(value);
        }}
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain px-[15px] py-3"
      >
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
              value={index < 0 ? '' : String(index)}
              className="h-control-md min-w-24 flex-[1.25] border-border shadow-xs"
              onValueChange={(value) => {
                const next = targets[Number(value)];
                if (next) selectStep(next);
              }}
            >
              {targets.map((item, position) => (
                <SelectItem key={item.sequence} value={String(position)}>
                  {String(position + 1).padStart(2, '0')} ·{' '}
                  {entityLabel(item.entityId)}
                </SelectItem>
              ))}
            </SelectField>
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
        <div className="flex shrink-0 items-center gap-2.5 overflow-x-auto border-b border-border">
          <Button
            type="button"
            variant="ghost"
            aria-pressed={mode === 'sample'}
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
            <TabsTrigger value="positive" className={modeTrigger}>
              正向联调
            </TabsTrigger>
            <TabsTrigger value="negative" className={modeTrigger}>
              负向用例{step ? ` (${cases.length})` : ''}
            </TabsTrigger>
          </TabsList>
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
                  report={report}
                  capturePaths={compiled?.captures}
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
                    initialCaseId={
                      opening?.mode === 'negative' &&
                      opening.stepRef === step.ref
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
          </>
        )}
      </Tabs>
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
            if (previous) selectStep(previous);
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
            if (next) selectStep(next);
          }}
        >
          下一步 <ChevronRight aria-hidden="true" />
        </Button>
      </footer>
    </section>
  );
}
