import { useEffect, useId, useMemo, useRef } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type { DomainGraph } from '@evidence-poc/evidence-model-core';
import { buildDomainStoryLayout } from '../../model/buildDomainStoryLayout';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import { StoryActorHeader } from './StoryActorHeader';
import { STORY_CARD_WIDTH, StoryStepRow } from './StoryStepRow';

export interface DomainStoryStageProps {
  playback: StoryPlaybackController;
  graph: DomainGraph;
  onRevealEntity: (entityId: string) => void;
}

function StoryDiagram({
  playback,
  graph,
  onRevealEntity,
}: DomainStoryStageProps) {
  const {
    scenes,
    forksByStep,
    blockedScenes,
    currentStepSequence,
    activeFlowId,
    forkedFrom,
    promotedBranch,
  } = playback;
  const promotedStep = promotedBranch ? currentStepSequence : undefined;
  const layout = useMemo(
    () =>
      buildDomainStoryLayout({
        scenes,
        graph,
        forksByStep,
        blockedScenes,
        promotedStep,
      }),
    [scenes, graph, forksByStep, blockedScenes, promotedStep],
  );
  const activeRow = layout.rows.find(
    ({ scene }) => scene.stepIndex === currentStepSequence,
  );
  const flow = playback.flows.find((f) => f.flowId === activeFlowId);
  const actions = useMemo(
    () => new Map(flow?.steps.map((step) => [step.sequence, step.activity])),
    [flow],
  );
  const parent =
    forkedFrom && playback.flows.find((f) => f.flowId === forkedFrom.storyId);
  const arrowId = useId();
  const activeCard = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    activeCard.current?.scrollIntoView({
      block: 'center',
      inline: 'nearest',
      behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    });
  }, [activeFlowId, currentStepSequence]);

  return (
    <>
      {forkedFrom && (
        <div className="flex shrink-0 items-center gap-2 border-b border-workbench-border bg-evidence-panel px-3 py-1 text-xs text-workbench-label">
          <span>分叉自</span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => playback.selectFlow(forkedFrom.storyId)}
          >
            返回《{parent?.flowTitle ?? forkedFrom.storyId}》
          </Button>
          {forkedFrom.reason && (
            <span className="truncate" title={forkedFrom.reason}>
              {forkedFrom.reason}
            </span>
          )}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain scroll-pt-24">
        <div
          className="relative mx-auto min-h-full"
          style={{ width: layout.width }}
        >
          <StoryActorHeader
            columns={layout.columns}
            contextBands={layout.contextBands}
            activeRow={activeRow}
          />
          <div className="relative" style={{ height: layout.height }}>
            <svg
              width={layout.width}
              height={layout.height}
              className="pointer-events-none absolute inset-0"
            >
              <defs>
                <marker
                  id={arrowId}
                  viewBox="0 0 8 8"
                  refX="7"
                  refY="4"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M0 0 L8 4 L0 8 Z" fill="context-stroke" />
                </marker>
              </defs>
              {layout.columns.map((column) => (
                <line
                  key={column.roleId}
                  aria-hidden="true"
                  x1={column.centerX}
                  x2={column.centerX}
                  y1={0}
                  y2={layout.height}
                  strokeDasharray="3 5"
                  className="stroke-workbench-border-strong"
                />
              ))}
              {layout.roleifyArcs.map((arc) => {
                const fromX = arc.fromX + STORY_CARD_WIDTH / 2;
                const toX = arc.toX + STORY_CARD_WIDTH / 2;
                const middleY = (arc.fromY + arc.toY) / 2;
                const bendX = Math.min(
                  layout.width - 12,
                  Math.max(fromX, toX) + 72,
                );
                const label = `第 ${arc.fromStepIndex} 步的凭证作为${arc.evidenceRoleLabel}供第 ${arc.toStepIndex} 步引用`;
                return (
                  <g key={arc.id} role="img" aria-label={label}>
                    <title>{label}</title>
                    <path
                      d={`M ${fromX} ${arc.fromY} Q ${bendX} ${arc.fromY} ${bendX} ${middleY} T ${toX + 2} ${arc.toY}`}
                      fill="none"
                      strokeDasharray="4 3"
                      strokeWidth={1.5}
                      className="stroke-evidence-role"
                      markerEnd={`url(#${arrowId})`}
                    />
                    <text
                      x={bendX}
                      y={middleY}
                      textAnchor="end"
                      className="fill-evidence-role stroke-workbench-background text-[11px]"
                      strokeWidth={4}
                      paintOrder="stroke"
                    >
                      {arc.evidenceRoleLabel}
                    </text>
                  </g>
                );
              })}
            </svg>
            <ol aria-label="领域故事步骤" className="absolute inset-0">
              {layout.rows.map((row) => (
                <StoryStepRow
                  key={row.scene.stepIndex}
                  row={row}
                  fromX={layout.columns[row.actorCol].centerX}
                  toX={layout.columns[row.targetCol].centerX}
                  action={
                    actions.get(row.scene.stepIndex) ??
                    row.scene.activity.actionPhrase
                  }
                  active={row === activeRow}
                  activeCardRef={row === activeRow ? activeCard : undefined}
                  breached={
                    row.scene.stepIndex === playback.breachedStep ||
                    (row === activeRow &&
                      Boolean(playback.journeyPreview?.triggeredRuleIds.length))
                  }
                  promoted={row === activeRow ? promotedBranch : undefined}
                  arrowId={arrowId}
                  onJump={playback.jumpToStep}
                  onSelectFlow={playback.selectFlow}
                  onRevealEntity={onRevealEntity}
                />
              ))}
            </ol>
          </div>
        </div>
      </div>
    </>
  );
}

export function DomainStoryStage(props: DomainStoryStageProps) {
  const { playback } = props;
  return (
    <section
      aria-label="领域故事图"
      data-region="domain-story-stage"
      aria-busy={playback.loading}
      className="flex min-h-0 min-w-0 flex-1 flex-col bg-workbench-background text-evidence-ink"
    >
      {playback.loading ? (
        <p role="status" className="m-auto p-4 text-sm text-workbench-muted">
          正在读取故事步骤…
        </p>
      ) : playback.error ? (
        <div
          role="alert"
          className="m-auto flex flex-col items-center gap-2 p-4 text-sm"
        >
          <p>{playback.error}</p>
          <Button type="button" onClick={playback.retry}>
            重试放映
          </Button>
        </div>
      ) : playback.scenes.length === 0 ? (
        <p className="m-auto p-4 text-sm text-workbench-muted">
          暂无可放映的步骤。请在场景工作台为故事添加业务步骤。
        </p>
      ) : (
        <StoryDiagram {...props} />
      )}
    </section>
  );
}
