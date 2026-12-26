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
      className="@container/story relative col-start-2 row-start-1 flex min-h-0 min-w-0 flex-col"
    >
      <div className="relative min-h-0 flex-1">{children}</div>
      <div className="relative z-40 shrink-0 border-t border-border bg-surface pt-2 pb-3">
        <div className="mx-auto flex min-h-11 w-full max-w-story-stage-width items-end px-[clamp(16px,4cqi,24px)]">
          {composer}
        </div>
      </div>
    </main>
  );
}
