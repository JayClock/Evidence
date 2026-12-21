import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ToggleGroup, ToggleGroupItem } from '@evidence/desktop-ui-kit';
import {
  implementationAudienceSchema,
  type ImplementationQuery,
} from '@evidence/schema';
import type { DeliveryHubController } from '../../state/useDeliveryHub';

const labels = {
  full: '完整',
  frontend: '前端',
  backend: '后端',
  testing: '测试',
} as const;

export function ImplementationContextPanel({
  reader,
  target,
}: {
  reader: NonNullable<DeliveryHubController['implementationContext']>;
  target: ImplementationQuery['target'];
}) {
  const [open, setOpen] = useState(false);
  const [audience, setAudience] = useState<keyof typeof labels>('full');
  const { data, error, isPending } = useQuery({
    queryKey: [...reader.scope, target, audience],
    queryFn: ({ signal }) =>
      reader.read({ target, audience }).then((view) => {
        signal.throwIfAborted();
        return view;
      }),
    enabled: open,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  });
  return (
    <details
      className="min-w-0"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">实现上下文</summary>
      {open && (
        <div className="mt-2 min-w-0">
          <ToggleGroup
            type="single"
            aria-label="实现上下文视角"
            className="flex-wrap"
            value={audience}
            onValueChange={(value) => {
              const next = implementationAudienceSchema.safeParse(value);
              if (next.success) setAudience(next.data);
            }}
          >
            {implementationAudienceSchema.options.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {labels[value]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {isPending && <p role="status">正在读取实现上下文…</p>}
          {error && <p role="status">{error.message}</p>}
          {data && (
            <pre
              tabIndex={0}
              aria-label="实现上下文 JSON"
              className="mt-2 max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs"
            >
              {JSON.stringify(data, null, 2)}
            </pre>
          )}
        </div>
      )}
    </details>
  );
}
