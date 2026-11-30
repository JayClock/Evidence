import { Compass } from 'lucide-react';

export const ViewModeBar = () => (
  <div
    data-canvas-control=""
    data-evidence-capture-hide=""
    data-workbench-chrome=""
    className="flex min-h-[38px] shrink-0 items-center justify-between border-b border-workbench-border bg-white px-4 py-1"
  >
    <span className="flex items-center gap-1.5 text-xs font-medium text-evidence-ink">
      <Compass aria-hidden="true" className="size-3.5" />
      业务旅程画布
    </span>
    <span className="text-[11px] text-workbench-muted">
      <kbd>{navigator.userAgent.includes('Macintosh') ? '⌘1' : 'Ctrl+1'}</kbd>{' '}
      总台账
    </span>
  </div>
);
