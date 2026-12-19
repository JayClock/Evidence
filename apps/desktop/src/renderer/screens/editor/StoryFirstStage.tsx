import type { ReactNode } from 'react';

export function StoryFirstStage({
  children,
  composer,
  inert,
}: {
  children: ReactNode;
  composer: ReactNode;
  inert?: boolean;
}) {
  return (
    <main
      id="workbench-story"
      inert={inert}
      data-region="story-first-stage"
      className="relative col-start-2 row-start-1 flex min-h-0 min-w-0 flex-col"
    >
      <div className="relative min-h-0 flex-1">{children}</div>
      <div className="relative z-40 shrink-0 border-t border-border bg-surface px-3.5 py-2">
        {composer}
      </div>
    </main>
  );
}
