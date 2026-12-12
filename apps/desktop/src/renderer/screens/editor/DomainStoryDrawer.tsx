import { useLiveChain } from '@evidence/desktop-feature-canvas';
import { cn } from '@evidence/desktop-ui-kit';
import type { AggregateStory } from '@evidence/schema';
const actions = {
  create: '创建',
  read: '读取',
  update: '更新',
  replace: '替换',
  delete: '删除',
};
export function DomainStoryDrawer({
  stories,
  activeId,
  select,
  label,
}: {
  stories: AggregateStory[];
  activeId?: string;
  select: (storyId: string, entityId: string, ref: string) => void;
  label: (id: string) => string;
}) {
  const chain = useLiveChain();
  return (
    <section
      aria-label="领域生命周期"
      className="h-full overflow-auto p-3 text-xs"
    >
      <h2 className="mb-3 font-semibold">领域生命周期</h2>
      {!stories.length && (
        <p className="text-muted-foreground">尚未编写领域故事。</p>
      )}
      {stories.map((story) => (
        <div key={story.id} className="mb-4">
          <h3 className="mb-1 font-medium">{story.title}</h3>
          {story.steps.map((step, i) => {
            const ref = `${story.id}#${step.id}`;
            return (
              <button
                key={ref}
                type="button"
                className={cn(
                  'block w-full rounded px-2 py-1.5 text-start hover:bg-accent',
                  activeId === story.id &&
                    chain.focusedStep === ref &&
                    'bg-accent font-semibold',
                )}
                onClick={() => {
                  select(story.id, step.entityRef, ref);
                  if (activeId === story.id && chain.enabled)
                    chain.focusStep(ref, step.entityRef);
                }}
              >
                {i + 1}. {actions[step.operation]}
                {label(step.entityRef)}
                <span className="mt-1 block text-muted-foreground">
                  {label(step.actingRoleRef)}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </section>
  );
}
