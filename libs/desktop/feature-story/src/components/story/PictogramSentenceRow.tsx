import {
  ArrowRight,
  ChevronDown,
  CircleCheck,
  FileText,
  UserRound,
} from 'lucide-react';
import type { Ref } from 'react';
import { storyRoleLabel, type StoryScene } from '@evidence/model-core';
import { ACCEPTANCE_STATUS_LABELS, Badge, cn } from '@evidence/desktop-ui-kit';
import {
  businessStoryRoleLabel,
  storyStepHeading,
} from '../../model/storyPresentation';
import { SemanticTermChip, type RenameSemanticTerm } from './SemanticTermChip';

export function PictogramSentenceRow({
  scene,
  open,
  contentId,
  needsDecision,
  blockLabel,
  changed,
  disputeCount,
  buttonRef,
  onToggle,
  onRename,
  editActivity,
  engineering = false,
}: {
  scene: StoryScene;
  open: boolean;
  contentId: string;
  needsDecision?: boolean;
  blockLabel?: string;
  changed?: boolean;
  disputeCount?: number;
  buttonRef?: Ref<HTMLButtonElement>;
  onToggle: () => void;
  onRename?: RenameSemanticTerm;
  editActivity?: boolean;
  engineering?: boolean;
}) {
  const { acceptanceStatus } = scene;
  const status = acceptanceStatus && ACCEPTANCE_STATUS_LABELS[acceptanceStatus];
  return (
    <div className="relative flex flex-wrap items-center min-h-[58px] gap-x-2 gap-y-1 rounded-[inherit] px-[17px] py-2 text-[13px] hover:bg-muted/50">
      <button
        ref={buttonRef}
        type="button"
        aria-label={storyStepHeading(scene, engineering)}
        data-story-step-toggle=""
        aria-expanded={open}
        aria-controls={contentId}
        onClick={onToggle}
        className="absolute inset-0 rounded-[inherit] focus-visible:outline-none"
      />
      <PictogramTerms
        scene={scene}
        onRename={onRename}
        editActivity={editActivity}
        engineering={engineering}
        timeline
      />
      {blockLabel ? (
        <Badge variant="warning">{blockLabel}</Badge>
      ) : needsDecision ? (
        <Badge
          variant="outline"
          className="border-warning-border bg-warning-subtle text-warning"
        >
          待拍板
        </Badge>
      ) : disputeCount ? (
        <Badge variant="warning">争议 {disputeCount}</Badge>
      ) : acceptanceStatus === 'compiled' ? (
        <span className="shrink-0 text-success" title={status?.label}>
          <CircleCheck aria-hidden="true" className="size-3.5" />
          <span className="sr-only">{status?.label}</span>
        </span>
      ) : (
        status && <Badge variant={status.variant}>{status.label}</Badge>
      )}
      {changed && <Badge variant="outline">本轮变化</Badge>}
      <ChevronDown
        aria-hidden="true"
        className={cn(
          'size-3.5 text-muted-foreground motion-safe:transition-[rotate] duration-(--duration-disclosure) ease-(--ease-enter)',
          open && 'rotate-180',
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
  timeline = false,
  engineering = false,
}: {
  scene: StoryScene;
  showParties?: boolean;
  timeline?: boolean;
  editActivity?: boolean;
  engineering?: boolean;
  onRename?: RenameSemanticTerm;
}) {
  const { actor, recipient, verb, workObject } = scene.activity;
  const showRecipient =
    recipient &&
    (engineering ||
      (!actor.instanceName && !recipient.instanceName) ||
      recipient.roleId !== actor.roleId);
  const roleCaption = engineering ? storyRoleLabel : businessStoryRoleLabel;
  const arrow = (
    <ArrowRight
      aria-hidden="true"
      className="size-3.5 shrink-0 text-muted-foreground"
    />
  );
  return (
    <span
      className={cn(
        'flex min-w-0 flex-1 flex-wrap items-center',
        timeline ? 'gap-x-2 gap-y-1' : 'gap-1',
      )}
    >
      <SemanticTermChip
        label={actor.roleLabel}
        caption={
          showParties || (!engineering && actor.instanceName)
            ? roleCaption(actor)
            : undefined
        }
        tone="role"
        icon={timeline ? UserRound : undefined}
        sentence={timeline}
        target={
          actor.roleId ? { kind: 'entity', entityId: actor.roleId } : undefined
        }
        onRename={onRename}
      />
      <SemanticTermChip
        label={verb}
        tone="context"
        plain={timeline}
        sentence={timeline}
        target={
          editActivity && scene.storyId
            ? { kind: 'activity', storyId: scene.storyId, stepId: scene.stepId }
            : undefined
        }
        onRename={onRename}
      />
      {!timeline && arrow}
      <SemanticTermChip
        label={workObject.entityLabel}
        caption={timeline ? undefined : `《${workObject.entityLabel}》`}
        tone="evidence"
        icon={timeline ? FileText : undefined}
        sentence={timeline}
        target={{ kind: 'entity', entityId: workObject.entityId }}
        onRename={onRename}
      />
      {showRecipient && (
        <>
          {arrow}
          {showParties && <span className="sr-only">接收方：</span>}
          <SemanticTermChip
            label={recipient.roleLabel}
            caption={
              showParties || (!engineering && recipient.instanceName)
                ? roleCaption(recipient)
                : undefined
            }
            tone="role"
            plain={timeline}
            sentence={timeline}
            target={{ kind: 'entity', entityId: recipient.roleId }}
            onRename={onRename}
          />
        </>
      )}
    </span>
  );
}
