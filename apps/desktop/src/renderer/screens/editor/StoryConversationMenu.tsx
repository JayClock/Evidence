import { useRef, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@evidence/desktop-ui-kit';

export type ConversationMenuRow = {
  scope: string;
  label: string;
  summary?: string;
};

export function StoryConversationMenu({
  label,
  trigger,
  rows,
  currentScope,
  status,
  onSelect,
}: {
  label: string;
  trigger: ReactNode;
  rows: readonly ConversationMenuRow[];
  currentScope?: string;
  status?: string;
  onSelect: (scope: string) => void;
}) {
  const selected = useRef<string>(undefined);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        aria-label={label}
        align="start"
        className="w-72 max-w-(--radix-dropdown-menu-content-available-width)"
        onCloseAutoFocus={(event) => {
          const scope = selected.current;
          selected.current = undefined;
          if (scope !== undefined) {
            event.preventDefault();
            onSelect(scope);
          }
        }}
      >
        <DropdownMenuLabel>{label}</DropdownMenuLabel>
        {!rows.length && (
          <DropdownMenuLabel>还没有对话或草稿。</DropdownMenuLabel>
        )}
        {status && (
          <DropdownMenuLabel role="status">{status}</DropdownMenuLabel>
        )}
        {rows.map(({ scope, label, summary }) => (
          <DropdownMenuItem
            key={scope}
            textValue={label}
            aria-current={scope === currentScope || undefined}
            title={label}
            onSelect={() => {
              selected.current = scope;
            }}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate">{label}</span>
              {summary && (
                <span
                  className="block truncate text-muted-foreground"
                  dir="auto"
                >
                  {summary}
                </span>
              )}
            </span>
            {scope === currentScope && (
              <Check aria-hidden className="size-3 shrink-0" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
