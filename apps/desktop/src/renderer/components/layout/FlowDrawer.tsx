import type { DeliveryStoryFlow } from '@evidence-poc/desktop-contracts/delivery';
import { ChevronDown } from 'lucide-react';
import { useMemo } from 'react';
import type { DomainStoryAST } from '@evidence-poc/evidence-schema';
import type { FlowHighlightResult } from '@evidence-poc/evidence-canvas-interaction';
import {
  groupStoryTree,
  isBusinessStory,
  isBusinessStep,
  type StoryTreeNode,
} from '@evidence-poc/evidence-model-core';
import {
  Badge,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  Button,
  cn,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_KIND_TO_ROLE,
  FLOW_KIND_SHORT_LABELS,
  FLOW_SEGMENT_LABELS,
  FlowDot,
} from '@evidence-poc/desktop-ui-kit';

type FlowDrawerProps = {
  onSelectRejection: (storyId: string) => void;
  coverage?: readonly DeliveryStoryFlow[];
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
  'w-full rounded px-2 py-1 text-start text-xs hover:bg-background focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary';

function FlowRow({
  entry,
  coverage,
  flow,
  activeStep,
  canPlay,
  onPlay,
  onSelectFlow,
  onSelectStep,
  onPreviewStep,
}: Omit<FlowDrawerProps, 'stories' | 'onSelectRejection'> & {
  entry: StoryTreeNode;
}) {
  const { story, children, forkSequence } = entry;
  const projected = coverage?.find((item) => item.storyId === story.id);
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
          selected && 'bg-muted font-semibold',
        )}
      >
        <FlowDot role={FLOW_KIND_TO_ROLE[story.kind]} />
        <span className="flex min-w-0 flex-col">
          <span className="break-words text-foreground">{story.title}</span>
          <span className="text-[10px] font-normal text-secondary-foreground">
            {FLOW_KIND_SHORT_LABELS[story.kind]}
            {projected &&
              ` · 验收覆盖 ${projected.steps.filter((step) => step.routeId).length}/${projected.steps.length}`}
            {forkSequence !== undefined && ` · 从第 ${forkSequence} 步转入`}
          </span>
        </span>
      </button>
      {selected && (
        <>
          {flow.preconditions.length > 0 && (
            <section className="mx-2 my-2 border-l border-border pl-2 text-xs text-muted-foreground">
              <h3 className="font-semibold">既定领域前提</h3>
              <ul className="list-disc space-y-0.5 pl-4">
                {flow.preconditions.map(({ ref, label, detail }) => (
                  <li key={ref} className="break-words">
                    已有{label}
                    {detail ? `《${detail}》` : ''}
                  </li>
                ))}
              </ul>
            </section>
          )}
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
                    'flex gap-2 text-secondary-foreground aria-[current=step]:bg-accent',
                  )}
                >
                  <span
                    className="inline-flex shrink-0 items-baseline gap-1 self-start rounded bg-surface px-1 font-semibold tabular-nums"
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
                      {flow.stepParticipants.get(step.sequence)?.roleifyEdgeIds
                        .length ? (
                        <small className="rounded border px-1">
                          跨合同变化点
                        </small>
                      ) : null}
                      {step.inherited && (
                        <small className="rounded border px-1">
                          {FLOW_SEGMENT_LABELS.shared}
                        </small>
                      )}
                      {step.breached && (
                        <small className="rounded bg-destructive-subtle px-1 text-destructive">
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
          className="ml-2 border-l border-border pl-1"
        >
          {children.map((child) => (
            <FlowRow
              key={child.story.id}
              entry={child}
              coverage={coverage}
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

export function FlowDrawer({
  stories,
  onSelectRejection,
  ...controls
}: FlowDrawerProps) {
  const { entries, count, negatives } = useMemo(() => {
    const visible = stories.filter(isBusinessStory);
    return {
      negatives: stories.filter((story) => story.kind === 'negative'),
      entries: groupStoryTree(visible, isBusinessStep),
      count: visible.length,
    };
  }, [stories]);
  const projectedSteps = controls.coverage
    ?.filter(isBusinessStory)
    .flatMap((item) => item.steps);

  return (
    <aside
      aria-label="业务流"
      data-workbench-chrome=""
      className="flex w-[220px] shrink-0 flex-col border-r border-border bg-surface"
    >
      <header className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-border px-3">
        <h2 className="text-xs font-semibold text-foreground">
          业务流 ({count})
        </h2>
        {projectedSteps && (
          <Badge title="所有业务流中已绑定接口的验收步骤">
            验收覆盖 {projectedSteps.filter((step) => step.routeId).length}/
            {projectedSteps.length}
          </Badge>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {entries.length ? (
          <ul>
            {entries.map((entry) => (
              <FlowRow key={entry.story.id} entry={entry} {...controls} />
            ))}
          </ul>
        ) : (
          <p className="px-1.5 py-1 text-xs text-muted-foreground">
            暂无业务流
          </p>
        )}
        <Collapsible asChild>
          <section className="mt-3 border-t border-border pt-2">
            <h3>
              <CollapsibleTrigger asChild disabled={negatives.length === 0}>
                <Button
                  variant="ghost"
                  size="xs"
                  className="group w-full justify-start"
                >
                  <ChevronDown
                    aria-hidden="true"
                    className="size-3 group-data-[state=closed]:-rotate-90"
                  />
                  拒收场景 ({negatives.length})
                </Button>
              </CollapsibleTrigger>
            </h3>
            <CollapsibleContent>
              <ul className="flex flex-col gap-1 px-2 py-1 text-xs">
                {negatives.map((story) => (
                  <li key={story.id}>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="h-auto min-h-6 w-full justify-start text-left whitespace-normal"
                      onClick={() => onSelectRejection(story.id)}
                    >
                      {story.title} · {story.steps.length} 步
                    </Button>
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </section>
        </Collapsible>
      </div>
    </aside>
  );
}
