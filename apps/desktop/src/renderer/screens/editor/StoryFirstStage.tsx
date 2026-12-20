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
      <div className="relative z-40 box-content flex h-11 shrink-0 items-end border-t border-border bg-background px-4 pt-2 pb-3 @min-[920px]/workspace:px-8">
        {composer}
      </div>
    </main>
  );
}
