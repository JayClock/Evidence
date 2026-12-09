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
import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import { NegativeCasesTable } from '@evidence/desktop-feature-inspector';
import { ChainAddressBar } from './ChainAddressBar';
import { ChainContextBar } from './ChainContextBar';
import { ChainContractPane } from './ChainContractPane';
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
  route,
}: {
  step: ChainStep;
  analysis: LiveDeliveryPreview;
  entityLabel: EntityLabel;
  route?: DeliveryReviewRoute;
}) {
  const chain = useLiveChain();
  const [mode, setMode] = useState('positive');
  const cases = Object.values(analysis.preview.negativeDefenses)
    .flatMap((items) => items ?? [])
    .filter(({ id }) => step.caseIds.includes(id));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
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
      <TabsList variant="underline" aria-label="联调用例" className="w-full">
        <TabsTrigger value="positive">正向联调</TabsTrigger>
        <TabsTrigger value="negative">负向用例 ({cases.length})</TabsTrigger>
        <TabsTrigger value="contract">契约</TabsTrigger>
      </TabsList>
      <TabsContent
        value="positive"
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2"
      >
        <ForwardPane step={step} entityLabel={entityLabel} />
      </TabsContent>
      <TabsContent
        value="negative"
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto"
      >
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
      </TabsContent>
      <TabsContent
        value="contract"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto"
      >
        <ChainContractPane route={route} entityLabel={entityLabel} />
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
  route,
}: {
  analysis: LiveDeliveryPreview | null;
  flowId?: string;
  chooseFlow: (id: string) => void;
  step?: ChainStep;
  entityLabel: EntityLabel;
  route?: DeliveryReviewRoute;
}) {
  const chain = useLiveChain();
  return (
    <section
      aria-label="链式联调"
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-x-hidden p-3 text-xs"
    >
      <ChainContextBar
        flows={analysis?.storyFlows}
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
      {!chain.enabled ? (
        <p className="text-muted-foreground">
          等待最新交付预览，或结束模型复核后再联调。
        </p>
      ) : step && analysis ? (
        <StepTabs
          key={`${flowId}/${step.ref}`}
          step={step}
          analysis={analysis}
          entityLabel={entityLabel}
          route={route}
        />
      ) : !chain.busy && !chain.error ? (
        <p className="text-muted-foreground">
          {flowId
            ? '请选择链路上的对象。'
            : '请先创建并绑定业务故事，再运行链式联调。'}
        </p>
      ) : null}
    </section>
  );
}
