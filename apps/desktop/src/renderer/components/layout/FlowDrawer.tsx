import { useMemo } from 'react';
import type { DomainStoryAST, StoryKind } from '@evidence-poc/evidence-schema';
import type {
  FlowHighlightResult,
  FlowSegmentRole,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  FLOW_HIGHLIGHT_STYLES,
  FLOW_KIND_TO_ROLE,
} from '@evidence-poc/desktop-feature-canvas';
import { Button, cn } from '@evidence-poc/desktop-ui-kit';

const kinds: Record<StoryKind, string> = {
  primary: '主流程',
  breach_branch: '违约分支',
  negative: '负向拒绝',
};
interface FlowEntry {
  story: DomainStoryAST;
  forkSequence?: number;
  children: FlowEntry[];
}

function groupFlows(stories: readonly DomainStoryAST[]): FlowEntry[] {
  const byId = new Map(stories.map((story) => [story.id, story]));
  const children = new Map<string, DomainStoryAST[]>();
  const roots: DomainStoryAST[] = [];
  for (const story of stories) {
    const parent = story.forkedFrom?.storyId;
    if (!parent || !byId.has(parent)) roots.push(story);
    else {
      const siblings = children.get(parent) ?? [];
      siblings.push(story);
      children.set(parent, siblings);
    }
  }
  roots.sort(
    (a, b) => Number(b.kind === 'primary') - Number(a.kind === 'primary'),
  );
  const visited = new Set<string>();
  function entry(story: DomainStoryAST, forkSequence?: number): FlowEntry[] {
    if (visited.has(story.id)) return [];
    visited.add(story.id);
    const local = [...story.steps].sort((a, b) => a.sequence - b.sequence);
    const anchors = new Map(
      local.map((s, i) => [s.id, (forkSequence ?? 0) + i + 1]),
    );
    return [
      {
        story,
        forkSequence,
        children: (children.get(story.id) ?? []).flatMap((child) =>
          entry(child, anchors.get(child.forkedFrom!.stepId)),
        ),
      },
    ];
  }
  // Keep drafts with a dangling or cyclic parent visible while their lineage is edited.
  return [...roots, ...stories].flatMap((story) => entry(story));
}

type FlowDrawerProps = {
  stories: readonly DomainStoryAST[];
  flow: FlowHighlightResult | null;
  activeStep: number | null;
  canPlay?: boolean;
  onPlay?: () => void;
  onSelectFlow: (storyId: string | null) => void;
  onSelectStep: (sequence: number) => void;
  onPreviewStep: (sequence: number | null) => void;
};

const rowClass =
  'w-full rounded px-2 py-1 text-start text-xs hover:bg-workbench-background focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-evidence-accent';

function FlowDot({ role }: { role: FlowSegmentRole }) {
  return (
    <span
      aria-hidden="true"
      className="size-1.5 shrink-0 rounded-full"
      style={{ backgroundColor: FLOW_HIGHLIGHT_STYLES[role] }}
    />
  );
}

function FlowRow({
  entry,
  flow,
  activeStep,
  canPlay,
  onPlay,
  onSelectFlow,
  onSelectStep,
  onPreviewStep,
}: Omit<FlowDrawerProps, 'stories'> & { entry: FlowEntry }) {
  const { story, children, forkSequence } = entry;
  const selected = flow?.storyId === story.id;
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        aria-expanded={selected}
        onClick={() => onSelectFlow(selected ? null : story.id)}
        className={cn(
          rowClass,
          'flex items-baseline gap-1.5',
          selected && 'bg-workbench-subtle font-semibold',
        )}
      >
        <FlowDot role={FLOW_KIND_TO_ROLE[story.kind]} />
        <span className="flex min-w-0 flex-col">
          <span className="break-words text-evidence-ink">{story.title}</span>
          <span className="text-[10px] font-normal text-workbench-label">
            {kinds[story.kind]}
            {forkSequence !== undefined && ` · 自 #${forkSequence} 分叉`}
          </span>
        </span>
      </button>
      {selected && (
        <>
          {onPlay && (
            <Button
              variant="outline"
              size="xs"
              className="mt-1 ml-2"
              onClick={onPlay}
              disabled={!canPlay}
            >
              播放模拟
            </Button>
          )}
          <ol aria-label={`${story.title}的步骤`} className="my-1">
            {flow.orderedSteps.map((step) => (
              <li key={step.sequence}>
                <button
                  type="button"
                  aria-current={
                    activeStep === step.sequence ? 'step' : undefined
                  }
                  disabled={step.progressState === 'blocked'}
                  title={step.summary}
                  onMouseEnter={() => onPreviewStep(step.sequence)}
                  onMouseLeave={() => onPreviewStep(null)}
                  onFocus={() => onPreviewStep(step.sequence)}
                  onBlur={() => onPreviewStep(null)}
                  onClick={() => onSelectStep(step.sequence)}
                  className={cn(
                    rowClass,
                    'flex gap-2 text-workbench-body aria-[current=step]:bg-evidence-active',
                  )}
                >
                  <span
                    className="inline-flex shrink-0 items-baseline gap-1 self-start rounded bg-white px-1 font-semibold tabular-nums"
                    style={{ color: FLOW_HIGHLIGHT_STYLES[step.role] }}
                  >
                    <FlowDot role={step.role} />
                    {step.label}
                  </span>
                  <span className="min-w-0">
                    <span className="line-clamp-2 break-words">
                      {step.summary}
                    </span>
                    <span className="flex flex-wrap items-center gap-1 empty:hidden">
                      {step.inherited && (
                        <small className="rounded border px-1">继承步</small>
                      )}
                      {step.breached && (
                        <small className="rounded bg-red-50 px-1 text-red-700">
                          触发违约
                        </small>
                      )}
                      {step.progressState === 'blocked' && (
                        <small className="rounded border px-1">已冻结</small>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      {children.length > 0 && (
        <ul
          aria-label={`${story.title}的分支`}
          className="ml-2 border-l border-workbench-border pl-1"
        >
          {children.map((child) => (
            <FlowRow
              key={child.story.id}
              entry={child}
              flow={flow}
              activeStep={activeStep}
              canPlay={canPlay}
              onPlay={onPlay}
              onSelectFlow={onSelectFlow}
              onSelectStep={onSelectStep}
              onPreviewStep={onPreviewStep}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function FlowDrawer({ stories, ...controls }: FlowDrawerProps) {
  const entries = useMemo(() => groupFlows(stories), [stories]);
  return (
    <aside
      aria-label="业务流"
      data-workbench-chrome=""
      className="flex w-[220px] shrink-0 flex-col border-r border-workbench-border bg-white"
    >
      <header className="flex h-9 shrink-0 items-center border-b border-workbench-border px-3">
        <h2 className="text-xs font-semibold text-evidence-ink">
          业务流 ({stories.length})
        </h2>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {entries.length ? (
          <ul>
            {entries.map((entry) => (
              <FlowRow key={entry.story.id} entry={entry} {...controls} />
            ))}
          </ul>
        ) : (
          <p className="px-1.5 py-1 text-xs text-workbench-muted">暂无业务流</p>
        )}
      </div>
    </aside>
  );
}
