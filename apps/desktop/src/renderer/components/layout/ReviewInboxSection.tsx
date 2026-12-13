import type { Assumption, DomainStoryAST } from '@evidence/schema';

export function ReviewInboxSection({
  pending,
  stories,
  onOpen,
}: {
  pending: readonly Assumption[];
  stories: readonly DomainStoryAST[];
  onOpen: (assumption: Assumption) => void;
}) {
  return (
    <section aria-label="待拍板收件箱" className="border-b border-border p-2">
      <h3 className="mb-1 flex items-center justify-between gap-2 px-1 text-xs font-semibold">
        待拍板收件箱
        <span className="text-muted-foreground tabular-nums">
          {pending.length}
        </span>
      </h3>
      {pending.length ? (
        <ul className="space-y-1">
          {pending.map((item) => {
            const title = stories.find(
              ({ id }) => id === item.targetRefs[0]?.storyId,
            )?.title;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="w-full rounded px-1.5 py-1 text-start text-xs hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary"
                  onClick={() => onOpen(item)}
                >
                  <span className="block wrap-anywhere font-medium">
                    {item.summary}
                  </span>
                  {title && (
                    <span className="text-muted-foreground">{title}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-1 text-xs text-muted-foreground">暂无待拍板假设</p>
      )}
    </section>
  );
}
