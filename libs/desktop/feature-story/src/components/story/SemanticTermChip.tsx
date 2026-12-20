import { useState } from 'react';
import { Pencil, type LucideIcon } from 'lucide-react';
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
  icon: Icon,
  sentence = false,
  plain = false,
}: {
  label: string;
  caption?: string;
  tone: Tone;
  icon?: LucideIcon;
  sentence?: boolean;
  plain?: boolean;
  target?: SemanticTermTarget;
  onRename?: RenameSemanticTerm;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(label);
  const [before, setBefore] = useState(label);
  const token = CATEGORY_TOKENS[tone];
  const style = plain
    ? undefined
    : {
        backgroundColor: token.businessFill,
        color: token.text,
        borderColor: token.borderMuted,
      };
  const chip = cn(
    'inline-flex h-auto min-w-0 items-center gap-1 whitespace-normal wrap-anywhere',
    sentence ? 'text-[13px]' : 'text-xs',
    plain
      ? 'border-0 p-0 font-normal'
      : 'min-h-5 rounded border px-1.5 py-0.5 font-semibold',
    sentence && !plain && 'min-h-[26px] px-2',
  );
  const content = (
    <>
      {Icon && <Icon aria-hidden="true" className="size-3 shrink-0" />}
      <span className="min-w-0">{caption}</span>
    </>
  );
  if (!target || !onRename)
    return (
      <span className={chip} style={style}>
        {content}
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
          title={`改名 ${label}`}
          className={cn(
            chip,
            'relative z-1 text-inherit hover:underline hover:underline-offset-2',
          )}
          style={style}
        >
          {content}
          {!sentence && (
            <Pencil aria-hidden="true" className="size-2.5 shrink-0" />
          )}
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
