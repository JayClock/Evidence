import { ArrowRight, ChevronRight } from 'lucide-react';
import type { Ref } from 'react';
import type { StoryScene } from '@evidence/model-core';
import { Badge, CATEGORY_TOKENS, cn } from '@evidence/desktop-ui-kit';

export function PictogramSentenceRow({
  scene,
  open,
  contentId,
  needsDecision,
  buttonRef,
  onToggle,
}: {
  scene: StoryScene;
  open: boolean;
  contentId: string;
  needsDecision?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  onToggle: () => void;
}) {
  const { activity, narrative, stepIndex, timing } = scene;
  const { actor, recipient, verb, workObject } = activity;
  const objectColor =
    workObject.entityKind === 'evidence' ? 'role' : 'evidence';
  const terms = (label: string, color: 'role' | 'participant' | 'evidence') => (
    <span
      className="rounded border px-1.5 py-0.5 font-medium wrap-anywhere"
      style={{
        backgroundColor: CATEGORY_TOKENS[color].businessFill,
        color: CATEGORY_TOKENS[color].text,
        borderColor: CATEGORY_TOKENS[color].borderMuted,
      }}
    >
      {label}
    </span>
  );
  return (
    <div className="relative flex flex-wrap items-center gap-1.5 rounded-[9px] px-2.5 py-2 text-xs hover:bg-muted/50">
      <button
        ref={buttonRef}
        type="button"
        aria-label={narrative.headline}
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
      <div
        className="flex min-w-0 flex-1 flex-wrap items-center gap-1"
        aria-hidden="true"
      >
        {terms(actor.roleLabel, 'role')}
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          <span>{verb}</span>
          <ArrowRight className="size-3.5" />
        </span>
        {terms(`《${workObject.entityLabel}》`, objectColor)}
        {recipient && (
          <>
            <ArrowRight className="size-3.5 text-muted-foreground" />
            {terms(recipient.roleLabel, 'role')}
          </>
        )}
      </div>
      {timing.rawIso && (
        <time
          className="text-muted-foreground tabular-nums"
          dateTime={timing.rawIso}
        >
          {timing.displayDate}
        </time>
      )}
      {needsDecision ? (
        <Badge
          variant="outline"
          className="border-warning-border bg-warning-subtle text-warning"
        >
          待拍板
        </Badge>
      ) : (
        scene.hardeningStatus === 'ready' && (
          <Badge
            variant="outline"
            className="border-success-border bg-success-subtle text-success"
          >
            已硬化
          </Badge>
        )
      )}
      <ChevronRight
        aria-hidden="true"
        className={cn('size-3.5 text-muted-foreground', open && 'rotate-90')}
      />
    </div>
  );
}
