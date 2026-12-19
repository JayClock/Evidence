import { useState } from 'react';
import { Pencil } from 'lucide-react';
import {
  Button,
  CATEGORY_TOKENS,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from '@evidence/desktop-ui-kit';

export type SemanticTermTarget =
  | { kind: 'entity'; entityId: string }
  | { kind: 'activity'; storyId: string; stepId: string };
export type RenameSemanticTerm = (
  target: SemanticTermTarget,
  previousLabel: string,
  label: string,
) => boolean | Promise<boolean>;

type Tone = 'role' | 'evidence' | 'participant' | 'context';

export function SemanticTermChip({
  label,
  caption = label,
  tone,
  target,
  onRename,
}: {
  label: string;
  caption?: string;
  tone: Tone;
  target?: SemanticTermTarget;
  onRename?: RenameSemanticTerm;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(label);
  const [before, setBefore] = useState(label);
  const token = CATEGORY_TOKENS[tone];
  const style = {
    backgroundColor: token.businessFill,
    color: token.text,
    borderColor: token.borderMuted,
  };
  const chip =
    'inline-flex h-auto min-h-5 min-w-0 gap-1 rounded border px-1.5 py-0.5 text-xs font-medium whitespace-normal wrap-anywhere';
  if (!target || !onRename)
    return (
      <span className={chip} style={style}>
        {caption}
      </span>
    );
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setBefore(label);
          setDraft(label);
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          size="xs"
          variant="outline"
          type="button"
          aria-label={`改名 ${label}`}
          className={cn(
            chip,
            'relative z-1 decoration-current/30 underline underline-offset-2',
          )}
          style={style}
        >
          <span className="min-w-0">{caption}</span>
          <Pencil aria-hidden="true" className="size-2.5 shrink-0" />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label="修改统一语言术语" className="w-64">
        <form
          className="flex items-center gap-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const next = draft.trim();
            if (
              next &&
              (next === before || (await onRename(target, before, next)))
            )
              setOpen(false);
          }}
        >
          <Input
            aria-label="新术语"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
          />
          <Button size="xs" type="submit" disabled={!draft.trim()}>
            同步
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
