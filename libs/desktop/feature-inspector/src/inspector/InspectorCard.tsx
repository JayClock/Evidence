import type { ReactNode } from 'react';
import { Card, cn } from '@evidence-poc/desktop-ui-kit';

export const paneClass =
  'flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3 text-xs';
export const footerClass = 'shrink-0 border-t border-border bg-surface p-2.5';

export function InspectorCard({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card
      asChild
      className={cn(
        'flex flex-col gap-2 p-2.5 wrap-anywhere shadow-inspector-card',
        className,
      )}
    >
      <section aria-label={title}>
        <h3 className="font-semibold">{title}</h3>
        {children}
      </section>
    </Card>
  );
}
