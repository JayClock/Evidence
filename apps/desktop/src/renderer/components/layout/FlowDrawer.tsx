import type { DeliveryStoryFlow } from '@evidence-poc/desktop-contracts/delivery';
import { useMemo } from 'react';
import type { DomainStoryAST, EntityAST } from '@evidence-poc/evidence-schema';
import type { FlowHighlightResult } from '@evidence-poc/evidence-canvas-interaction';
import {
  groupStoryTree,
  type StoryTreeNode,
} from '@evidence-poc/evidence-model-core';
import {
  Badge,
  Button,
  cn,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_KIND_TO_ROLE,
  FLOW_KIND_SHORT_LABELS,
  FlowDot,
} from '@evidence-poc/desktop-ui-kit';

type FlowDrawerProps = {
  coverage?: readonly DeliveryStoryFlow[];
  stories: readonly DomainStoryAST[];
  contexts?: readonly EntityAST[];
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
}: Omit<FlowDrawerProps, 'stories'> & {
  entry: StoryTreeNode;
}) {
  const { story, children, forkSequence } = entry;
  const projected = coverage
    ?.find((item) => item.storyId === story.id)
    ?.steps.filter(({ origin }) => origin === 'local');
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
              ` · 验收覆盖 ${projected.filter((step) => step.routeId).length}/${projected.length}`}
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
            {flow.orderedSteps
              .filter(({ inherited }) => !inherited)
              .map((step, index) => (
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
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 break-words">
                        {step.summary}
                      </span>
                      <span className="flex flex-wrap items-center gap-1 empty:hidden">
                        {flow.stepParticipants.get(step.sequence)
                          ?.roleifyEdgeIds.length ? (
                          <small className="rounded border px-1">
                            跨合同变化点
                          </small>
                        ) : null}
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
  contexts,
  ...controls
}: FlowDrawerProps) {
  const groups = useMemo(() => {
    const byContext = new Map<string, DomainStoryAST[]>();
    for (const story of stories) {
      const group = byContext.get(story.primaryContextRef) ?? [];
      group.push(story);
      byContext.set(story.primaryContextRef, group);
    }
    const labels = new Map(contexts?.map(({ id, label }) => [id, label]));
    return [...byContext].map(([id, group]) => ({
      id,
      label: labels.get(id) ?? id,
      entries: groupStoryTree(group),
    }));
  }, [stories, contexts]);
  const projectedSteps = controls.coverage?.flatMap((item) =>
    item.steps.filter(({ origin }) => origin === 'local'),
  );

  return (
    <aside
      aria-label="业务流"
      data-workbench-chrome=""
      className="flex w-[220px] shrink-0 flex-col border-r border-border bg-surface"
    >
      <header className="flex h-9 shrink-0 items-center justify-between gap-1 border-b border-border px-3">
        <h2 className="text-xs font-semibold text-foreground">
          业务流 ({stories.length})
        </h2>
        {projectedSteps && (
          <Badge title="所有业务流中已绑定接口的验收步骤">
            验收覆盖 {projectedSteps.filter((step) => step.routeId).length}/
            {projectedSteps.length}
          </Badge>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {groups.length ? (
          groups.map(({ id, label, entries }) => (
            <details key={id} open className="mb-1">
              <summary className="cursor-pointer rounded px-2 py-1 text-xs font-semibold">
                {label}
              </summary>
              <ul>
                {entries.map((entry) => (
                  <FlowRow key={entry.story.id} entry={entry} {...controls} />
                ))}
              </ul>
            </details>
          ))
        ) : (
          <p className="px-1.5 py-1 text-xs text-muted-foreground">
            暂无业务流
          </p>
        )}
      </div>
    </aside>
  );
}
