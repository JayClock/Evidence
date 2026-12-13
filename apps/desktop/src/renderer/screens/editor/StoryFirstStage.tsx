import type { ReactNode } from 'react';

export function StoryFirstStage({ children }: { children: ReactNode }) {
  return (
    <main
      id="workbench-story"
      data-region="story-first-stage"
      className="relative col-start-2 row-start-1 min-h-0 min-w-0"
    >
      {children}
    </main>
  );
}
