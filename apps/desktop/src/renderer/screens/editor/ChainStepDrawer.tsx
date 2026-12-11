import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@evidence/desktop-ui-kit';
import { useLiveChain } from '@evidence/desktop-feature-canvas';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { NegativeCasesTable } from '@evidence/desktop-feature-inspector';
import { ChainAddressBar } from './ChainAddressBar';
import { ChainContextBar } from './ChainContextBar';
import { ChainContractPane } from './ChainContractPane';
import {
  ChainReadinessNotice,
  type ChainGuidance,
} from './ChainReadinessNotice';
import type { ResolvedEngineeringRoute } from './resolveChainRoute';
import type { ChainStep, EntityLabel } from './ChainRailContent';
import { ChainRequestPane, type RequestTab } from './ChainRequestPane';
import { ChainResponseDock } from './ChainResponseDock';

const paneMinPx = 120;
const handlePx = 3;

function ForwardPane({
  step,
  entityLabel,
}: {
  step: ChainStep;
  entityLabel: EntityLabel;
}) {
  const { busy } = useLiveChain();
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
              <ChainResponseDock receipt={step.receipt} busy={busy} />
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    </>
  );
}

function StepTabs({
  step,
  analysis,
  entityLabel,
  resolved,
  guidance,
  flowId,
  onOpenDelivery,
}: {
  step?: ChainStep;
  analysis: LiveDeliveryPreview;
  entityLabel: EntityLabel;
  resolved: ResolvedEngineeringRoute;
  guidance: ChainGuidance;
  flowId?: string;
  onOpenDelivery: () => void;
}) {
  const chain = useLiveChain();
  const [mode, setMode] = useState(
    resolved.readinessKind === 'executable' ? 'positive' : 'contract',
  );
  const cases = step
    ? Object.values(analysis.preview.negativeDefenses)
        .flatMap((items) => items ?? [])
        .filter(({ id }) => step.caseIds.includes(id))
    : [];
  const notice = (
    <ChainReadinessNotice
      kind={resolved.readinessKind}
      flowId={flowId}
      hasStories={analysis.storyFlows.length > 0}
      guidance={guidance}
    />
  );
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      !step ||
      mode !== 'positive' ||
      chain.busy ||
      event.defaultPrevented ||
      event.key !== 'Enter' ||
      !(event.metaKey || event.ctrlKey) ||
      event.repeat ||
      event.nativeEvent.isComposing ||
      !(event.target instanceof Element) ||
      !event.currentTarget.contains(event.target) ||
      event.target.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="combobox"], dialog, [role="dialog"]',
      )
    )
      return;
    event.preventDefault();
    chain.runTo(step.ref);
  };

  return (
    <Tabs
      value={mode}
      onValueChange={setMode}
      onKeyDownCapture={onKeyDown}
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
        <TabsTrigger value="contract" className="shrink-0">
          契约
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="positive"
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
      >
        {step ? (
          <ForwardPane step={step} entityLabel={entityLabel} />
        ) : (
          <div className="min-h-0 overflow-y-auto">{notice}</div>
        )}
      </TabsContent>
      <TabsContent
        value="negative"
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto"
      >
        {step ? (
          <NegativeCasesTable
            cases={cases}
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
          notice
        )}
      </TabsContent>
      <TabsContent
        value="contract"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto"
      >
        <ChainContractPane
          route={resolved.route}
          entityLabel={entityLabel}
          selectedForExport={resolved.selectedForExport}
          onOpenDelivery={onOpenDelivery}
        />
      </TabsContent>
    </Tabs>
  );
}

export function ChainStepDrawer({
  analysis,
  flowId,
  chooseFlow,
  step,
  entityLabel,
  targetKey,
  resolved,
  guidance,
  onOpenDelivery,
}: {
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  chooseFlow: (id: string) => void;
  step?: ChainStep;
  entityLabel: EntityLabel;
  targetKey?: string;
  resolved: ResolvedEngineeringRoute;
  guidance: ChainGuidance;
  onOpenDelivery: () => void;
}) {
  const chain = useLiveChain();
  const { readinessKind } = resolved;
  const { progress, atOrBeyondFrontier } = guidance;
  const prefixLabel =
    progress && `已就绪 ${progress.compiledCount} / ${progress.totalCount} 步`;
  const status =
    readinessKind === 'structural_only'
      ? '结构走查 · 尚无验收故事'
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
      <ChainContextBar
        flows={analysis?.storyFlows}
        readiness={analysis?.storyReadiness}
        executable={readinessKind === 'executable'}
        flowId={flowId}
        chooseFlow={chooseFlow}
      />
      {chain.error && (
        <p role="alert" className="wrap-anywhere text-destructive">
          {chain.error}
        </p>
      )}
      {chain.busy && !chain.snapshot && (
        <p role="status" className="text-muted-foreground">
          正在启动联调会话…
        </p>
      )}
      {analysis ? (
        <>
          {status && (
            <p
              role="status"
              className="shrink-0 rounded-md bg-surface px-2 py-1.5 text-muted-foreground"
            >
              {status}
            </p>
          )}
          <StepTabs
            key={JSON.stringify([
              flowId,
              step?.ref ?? targetKey,
              readinessKind,
            ])}
            step={step}
            analysis={analysis}
            entityLabel={entityLabel}
            resolved={resolved}
            guidance={guidance}
            flowId={flowId}
            onOpenDelivery={onOpenDelivery}
          />
        </>
      ) : (
        <p className="text-muted-foreground">等待交付预览，以查看接口契约。</p>
      )}
    </section>
  );
}
