import type { ReactNode, Ref } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, CollapsibleTrigger } from '@evidence/desktop-ui-kit';

export function TrialDisclosure({
  children,
  ref,
}: {
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <CollapsibleTrigger asChild>
      <Button
        ref={ref}
        type="button"
        variant="ghost"
        size="xs"
        className="group h-auto max-w-full text-start wrap-anywhere whitespace-normal"
      >
        {children}
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 group-aria-expanded:rotate-180"
        />
      </Button>
    </CollapsibleTrigger>
  );
}

export function TrialError({
  title,
  children,
  action,
  onRetry,
}: {
  title: string;
  children: ReactNode;
  action: string;
  onRetry: (() => void) | 'submit';
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="alert" className="min-w-0 flex-1 basis-48 wrap-anywhere">
        <strong className="font-semibold text-destructive">{title}</strong>{' '}
        {children}
      </p>
      <Button
        type={onRetry === 'submit' ? 'submit' : 'button'}
        size="xs"
        onClick={onRetry === 'submit' ? undefined : onRetry}
      >
        {action}
      </Button>
    </div>
  );
}
