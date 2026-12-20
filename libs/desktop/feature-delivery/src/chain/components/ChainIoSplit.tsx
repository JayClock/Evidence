import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@evidence/desktop-ui-kit';

const paneMinPx = 120;
const handlePx = 9;

export function ChainIoSplit({
  request,
  response,
}: {
  request: ReactNode;
  response: ReactNode;
}) {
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
      if (height > 0)
        setMinSize(Math.min(50, Math.max(20, (paneMinPx / height) * 100)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={split}
      className="min-h-[278px] min-w-0 flex-1 overflow-hidden rounded-lg border border-border"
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
          {request}
        </ResizablePanel>
        <ResizableHandle
          className="border-y border-border bg-muted before:h-[3px] before:w-8 before:rounded-full before:bg-border-strong hover:before:bg-primary focus-visible:before:bg-primary"
          title="拖动或按上下箭头调整，双击还原"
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
          {response}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
