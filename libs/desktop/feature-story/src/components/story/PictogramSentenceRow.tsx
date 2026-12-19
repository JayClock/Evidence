import { ArrowRight, ChevronRight } from 'lucide-react';
import type { Ref } from 'react';
import { storyRoleLabel, type StoryScene } from '@evidence/model-core';
import { ACCEPTANCE_STATUS_LABELS, Badge, cn } from '@evidence/desktop-ui-kit';
import { SemanticTermChip, type RenameSemanticTerm } from './SemanticTermChip';

export function PictogramSentenceRow({
  scene,
  open,
  contentId,
  needsDecision,
  changed,
  disputeCount,
  buttonRef,
  onToggle,
  onRename,
  editActivity,
}: {
  scene: StoryScene;
  open: boolean;
  contentId: string;
  needsDecision?: boolean;
  changed?: boolean;
  disputeCount?: number;
  buttonRef?: Ref<HTMLButtonElement>;
  onToggle: () => void;
  onRename?: RenameSemanticTerm;
  editActivity?: boolean;
}) {
  const { narrative, stepIndex, timing, acceptanceStatus } = scene;
  const status = acceptanceStatus && ACCEPTANCE_STATUS_LABELS[acceptanceStatus];
  return (
    <div className="relative flex flex-wrap items-center gap-1.5 rounded-[9px] px-2.5 py-2 text-xs hover:bg-muted/50">
      <button
        ref={buttonRef}
        type="button"
        aria-label={narrative.headline}
        data-story-step-toggle=""
        aria-expanded={open}
        aria-controls={contentId}
        onClick={onToggle}
        className="absolute inset-0 rounded-[inherit] focus-visible:outline-2 focus-visible:outline-primary"
      />
      <span
        aria-hidden="true"
        className={cn(
          'flex size-[22px] shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-muted-foreground tabular-nums',
          open && 'bg-primary text-primary-foreground',
        )}
      >
        {stepIndex}
      </span>
      <PictogramTerms
        scene={scene}
        onRename={onRename}
        editActivity={editActivity}
      />
      {!open && status && (
        <Badge variant={status.variant}>{status.label}</Badge>
      )}
      {!open && timing.rawIso && (
        <time
          className="text-muted-foreground tabular-nums"
          dateTime={timing.rawIso}
        >
          {timing.displayDate}
        </time>
      )}
      {needsDecision && (
        <Badge
          variant="outline"
          className="border-warning-border bg-warning-subtle text-warning"
        >
          待拍板
        </Badge>
      )}
      {changed && <Badge variant="outline">本轮变化</Badge>}
      {!!disputeCount && <Badge variant="warning">争议 {disputeCount}</Badge>}
      <ChevronRight
        aria-hidden="true"
        className={cn(
          'size-3.5 text-muted-foreground motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)',
          open && 'rotate-90',
        )}
      />
    </div>
  );
}

export function PictogramTerms({
  scene,
  onRename,
  showParties = false,
  editActivity = false,
}: {
  scene: StoryScene;
  showParties?: boolean;
  editActivity?: boolean;
  onRename?: RenameSemanticTerm;
}) {
  const { actor, recipient, verb, workObject } = scene.activity;
  const arrow = (
    <ArrowRight
      aria-hidden="true"
      className="size-3.5 shrink-0 text-muted-foreground"
    />
  );
  return (
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
      <SemanticTermChip
        label={actor.roleLabel}
        caption={showParties ? storyRoleLabel(actor) : undefined}
        tone="role"
        target={
          actor.roleId ? { kind: 'entity', entityId: actor.roleId } : undefined
        }
        onRename={onRename}
      />
      <SemanticTermChip
        label={verb}
        tone="context"
        target={
          editActivity && scene.storyId
            ? { kind: 'activity', storyId: scene.storyId, stepId: scene.stepId }
            : undefined
        }
        onRename={onRename}
      />
      {arrow}
      <SemanticTermChip
        label={workObject.entityLabel}
        caption={`《${workObject.entityLabel}》`}
        tone={workObject.entityKind === 'evidence' ? 'role' : 'evidence'}
        target={{ kind: 'entity', entityId: workObject.entityId }}
        onRename={onRename}
      />
      {recipient && (
        <>
          {arrow}
          {showParties && <span className="sr-only">接收方：</span>}
          <SemanticTermChip
            label={recipient.roleLabel}
            caption={showParties ? storyRoleLabel(recipient) : undefined}
            tone="role"
            target={{ kind: 'entity', entityId: recipient.roleId }}
            onRename={onRename}
          />
        </>
      )}
    </span>
  );
}
