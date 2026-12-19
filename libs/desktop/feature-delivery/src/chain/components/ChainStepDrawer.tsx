import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Button,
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
import {
  activeChainStepOf,
  type ChainReadiness,
} from '../state/activeChainStep';
import type { ChainStep, EntityLabel } from './ChainRailContent';
import { ChainRequestPane, type RequestTab } from './ChainRequestPane';
import { ChainResponseDock } from './ChainResponseDock';

const paneMinPx = 120;
const handlePx = 3;

function ForwardPane({
  chain,
  step,
  entityLabel,
}: {
  chain: ChainSession;
  step: ChainStep;
  entityLabel: EntityLabel;
}) {
  const [requestTab, setRequestTab] = useState<RequestTab>('body');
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
              style={{ height: handlePx }}
            />
            <ResizablePanel
              id="chain-response"
              order={2}
              defaultSize={55}
              minSize={minSize}
            >
              <ChainResponseDock receipt={step.receipt} busy={chain.busy} />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    </>
  );
}

function StepTabs({
  chain,
  step,
  analysis,
  entityLabel,
  readinessKind,
  guidance,
  flowId,
  opening,
}: {
  chain: ChainSession;
  step?: ChainStep;
  analysis: LiveDeliveryPreview | null;
  entityLabel: EntityLabel;
  readinessKind: ChainReadiness;
  guidance: ChainGuidance;
  flowId?: string;
  opening?: ChainStepOpenIntent;
}) {
  const [mode, setMode] = useState<'positive' | 'negative'>(
    opening?.mode === 'negative' ? 'negative' : 'positive',
  );
  const cases =
    step && analysis
      ? Object.values(analysis.preview.negativeDefenses)
          .flatMap((items) => items ?? [])
          .filter(({ id }) => step.caseIds.includes(id))
      : [];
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
    <Tabs
      value={mode}
      onValueChange={(value) => {
        if (value === 'positive' || value === 'negative') setMode(value);
      }}
      onKeyDown={onKeyDown}
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
    >
      <TabsList
        variant="underline"
        aria-label="联调用例"
        className="w-full overflow-x-auto"
      >
        <TabsTrigger value="positive" className="shrink-0">
          正向联调
        </TabsTrigger>
        <TabsTrigger value="negative" className="shrink-0">
          {step ? `负向用例 (${cases.length})` : '负向用例'}
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="positive"
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
      >
        {step ? (
          <ForwardPane chain={chain} step={step} entityLabel={entityLabel} />
        ) : (
          <div className="min-h-0 overflow-y-auto">
            {analysis ? (
              <ChainReadinessNotice
                kind={readinessKind}
                flowId={flowId}
                hasStories={analysis.storyFlows.length > 0}
                guidance={guidance}
              />
            ) : (
              <p className="text-muted-foreground">等待当前模型的交付预览…</p>
            )}
          </div>
        )}
      </TabsContent>
      <TabsContent
        value="negative"
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto"
      >
        {step ? (
          <NegativeCasesTable
            cases={cases}
            initialCaseId={
              opening?.mode === 'negative' ? opening.caseId : undefined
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
        ) : (
          <p className="text-muted-foreground">
            当前步骤暂无可运行的负向用例。
          </p>
        )}
      </TabsContent>
    </Tabs>
  );
}

export function ChainStepDrawer({
  chain,
  analysis,
  flowId,
  chooseFlow,
  target,
  domain,
  stale,
  projection,
  entityLabel,
  onJumpToStep,
  onGenerateScenario,
  onRehearsalPrefix,
  onOpenCentralContract,
  deliveryError,
  opening,
  openingVersion,
}: {
  chain: ChainSession;
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  chooseFlow: (id: string) => void;
  target?: ActiveChainTarget;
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
  deliveryError?: string | null;
  opening?: ChainStepOpenIntent;
  openingVersion?: number;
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
  return (
    <section
      aria-label="链式联调"
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-x-hidden p-3 text-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-1.5">
        <ChainContextBar
          chain={chain}
          flows={domain ? undefined : analysis?.storyFlows}
          readiness={analysis?.storyReadiness}
          executable={readinessKind === 'executable'}
          flowId={flowId}
          chooseFlow={chooseFlow}
        />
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
      </div>
      {(chain.error || deliveryError) && (
        <p role="alert" className="wrap-anywhere text-destructive">
          {chain.error || deliveryError}
        </p>
      )}
      {chain.busy && !chain.snapshot && (
        <p role="status" className="text-muted-foreground">
          正在启动联调会话…
        </p>
      )}
      {analysis && status && (
        <p
          role="status"
          className="shrink-0 rounded-md bg-surface px-2 py-1.5 text-muted-foreground"
        >
          {status}
        </p>
      )}
      <StepTabs
        chain={chain}
        key={JSON.stringify([flowId, targetKey ?? step?.ref, openingVersion])}
        opening={target?.ref === opening?.stepRef ? opening : undefined}
        step={step}
        analysis={analysis}
        entityLabel={entityLabel}
        readinessKind={readinessKind}
        guidance={{
          progress,
          atOrBeyondFrontier,
          frontierGaps,
          previousReadyStep,
          onJumpToStep,
          onRehearsalPrefix,
          onGenerateScenario,
        }}
        flowId={flowId}
      />
    </section>
  );
}
