import type { ReactNode } from 'react';

export function CompanionGraphPane({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  return (
    <aside
      id="workbench-canvas"
      aria-label="伴随四色图"
      hidden={!open}
      className="relative col-start-3 row-start-1 min-h-0 min-w-0 overflow-hidden border-l border-border bg-background"
    >
      {children}
    </aside>
  );
}
