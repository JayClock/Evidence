import type { ReactNode } from 'react';
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@evidence/desktop-ui-kit';
import type { DocumentCardFieldOrigin } from '@evidence/model-core';

export const originLabel: Record<DocumentCardFieldOrigin, string> = {
  submitted: '本张单据填写',
  derived: '按业务约定核算',
  referenced: '沿用前置单据',
};

export function ValueProvenancePopover({
  label,
  origin,
  explanation,
  children,
}: {
  label: string;
  origin: DocumentCardFieldOrigin;
  explanation?: string;
  children?: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="xs"
          variant="ghost"
          aria-label={`查看${label}的数值来源`}
          className="h-auto max-w-full gap-1 px-1 text-right"
        >
          {children}
          <span
            aria-hidden="true"
            className="inline-grid size-3 shrink-0 place-items-center rounded-full border border-current text-[9px] leading-none text-muted-foreground"
          >
            i
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 space-y-1 text-xs" align="end">
        <p className="font-semibold">
          {label} · {originLabel[origin]}
        </p>
        {explanation && (
          <p className="wrap-anywhere text-muted-foreground">{explanation}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
