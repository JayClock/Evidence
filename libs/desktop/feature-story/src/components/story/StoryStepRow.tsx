import type { Ref } from 'react';
import { GitBranch, LocateFixed } from 'lucide-react';
import { Badge, Button, cn } from '@evidence-poc/desktop-ui-kit';
import {
  STORY_BRANCH_HEIGHT,
  STORY_ROW_HEIGHT,
  type StoryRowLayout,
} from '../../model/buildDomainStoryLayout';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';

export const STORY_CARD_WIDTH = 176;

export function StoryStepRow({
  row,
  fromX,
  toX,
  action,
  active,
  breached,
  promoted,
  activeCardRef,
  arrowId,
  onJump,
  onSelectFlow,
  onRevealEntity,
}: {
  row: StoryRowLayout;
  fromX: number;
  toX: number;
  action: string;
  active: boolean;
  breached: boolean;
  promoted?: StoryPlaybackController['promotedBranch'];
  activeCardRef?: Ref<HTMLSpanElement>;
  arrowId: string;
  onJump: (sequence: number) => void;
  onSelectFlow: StoryPlaybackController['selectFlow'];
  onRevealEntity: (entityId: string) => void;
}) {
  const { scene, workObjectCenterX, forks, blocked, selfLoop } = row;
  const { actor, actionPhrase, workObject, rejectedExample } = scene.activity;
  const cardLeft = workObjectCenterX - STORY_CARD_WIDTH / 2;
  const direction = fromX < toX ? 1 : -1;
  const arrow = selfLoop
    ? `M ${fromX} 24 H ${cardLeft + STORY_CARD_WIDTH + 3} q 10 0 10 10 v 5 q 0 10 -10 10 H ${fromX + 4}`
    : `M ${fromX} 36 H ${toX - direction * 4}`;
  const revealLabel = `定位结构画布 · ${workObject.entityLabel}`;
  return (
    <li
      className="absolute inset-x-0"
      style={{ top: row.y - STORY_ROW_HEIGHT / 2 }}
    >
      <div className="relative" style={{ height: STORY_ROW_HEIGHT }}>
        <button
          type="button"
          aria-current={active ? 'step' : undefined}
          disabled={blocked}
          aria-label={`第 ${scene.stepIndex} 步 · ${actor.roleLabel}${actionPhrase}`}
          onClick={() => onJump(scene.stepIndex)}
          onDoubleClick={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest('[data-work-object]')
            )
              onRevealEntity(workObject.entityId);
          }}
          className={cn(
            'absolute inset-0 w-full rounded-md text-workbench-label hover:bg-evidence-hover/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-evidence-accent',
            active && 'bg-evidence-active/55 text-evidence-accent',
            blocked && 'text-workbench-muted',
            (rejectedExample || breached) && 'text-evidence-evidence',
          )}
        >
          <svg
            aria-hidden="true"
            width="100%"
            height={STORY_ROW_HEIGHT}
            className="absolute inset-0"
          >
            <path
              d={arrow}
              fill="none"
              stroke="currentColor"
              strokeWidth={active ? 2.5 : 1.5}
              strokeDasharray={blocked || rejectedExample ? '5 4' : undefined}
              markerEnd={`url(#${arrowId})`}
            />
            <circle
              cx={fromX}
              cy={selfLoop ? 24 : 36}
              r={13}
              className={cn(
                'fill-evidence-panel stroke-current',
                active && 'fill-current',
              )}
              strokeWidth={1.5}
            />
            <text
              x={fromX}
              y={selfLoop ? 24 : 36}
              dy="0.35em"
              textAnchor="middle"
              className={cn(
                'fill-current text-xs font-semibold',
                active && 'fill-white',
              )}
            >
              {scene.stepIndex}
            </text>
            <g transform={`translate(${cardLeft} 20)`}>
              <path
                d="M 0 0 H 164 L 176 12 V 32 H 0 Z"
                className="fill-evidence-panel stroke-current"
              />
              <path
                d="M 164 0 V 12 H 176"
                className="fill-evidence-surface stroke-current"
              />
            </g>
          </svg>
          <span
            className="absolute top-0 -translate-x-1/2 truncate text-xs font-medium"
            style={{ left: workObjectCenterX, maxWidth: STORY_CARD_WIDTH + 36 }}
            title={`${actor.roleLabel}${actionPhrase}`}
          >
            {action}
          </span>
          <span
            ref={activeCardRef}
            data-work-object={workObject.entityId}
            className="absolute top-5 flex h-8 items-center pl-3 pr-9 text-left text-xs font-semibold"
            style={{ left: cardLeft, width: STORY_CARD_WIDTH }}
            title={workObject.entityLabel}
          >
            <span className="line-clamp-2 wrap-anywhere leading-[14px]">
              {workObject.entityLabel}
            </span>
          </span>
        </button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="absolute top-6"
          style={{ left: cardLeft + STORY_CARD_WIDTH - 34 }}
          aria-label={revealLabel}
          title={revealLabel}
          onClick={() => onRevealEntity(workObject.entityId)}
        >
          <LocateFixed aria-hidden="true" size={14} />
        </Button>
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 flex flex-col items-start justify-center gap-0.5',
            (selfLoop || direction === 1) && '-translate-x-full',
          )}
          style={{ left: fromX + (selfLoop || direction === 1 ? -20 : 20) }}
        >
          {scene.inherited && <Badge variant="outline">继承步</Badge>}
          {rejectedExample && <Badge variant="evidence">预期拒绝</Badge>}
          {breached && <Badge variant="destructive">触发违约</Badge>}
          {blocked && <Badge>已冻结</Badge>}
        </div>
      </div>
      <div
        className="flex flex-col items-start"
        style={{ marginLeft: cardLeft }}
      >
        {promoted && (
          <div
            className="flex items-center"
            style={{ height: STORY_BRANCH_HEIGHT }}
          >
            <span
              className="max-w-56 truncate rounded border border-dashed border-evidence-role bg-evidence-panel px-2 py-1 text-xs text-evidence-role"
              title={promoted.entity.label}
            >
              新增分支 · {promoted.entity.label}
            </span>
          </div>
        )}
        {forks.map(({ flow, step }) => (
          <div
            key={flow.flowId}
            className="flex items-center"
            style={{ height: STORY_BRANCH_HEIGHT }}
          >
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="max-w-56"
              title={flow.forkedFrom?.reason ?? flow.flowTitle}
              onClick={() => onSelectFlow(flow.flowId, step)}
            >
              <GitBranch
                aria-hidden="true"
                size={14}
                data-icon="inline-start"
              />
              <span className="truncate">分支 · {flow.flowTitle}</span>
            </Button>
          </div>
        ))}
      </div>
    </li>
  );
}
