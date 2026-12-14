import { useState } from 'react';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';

export function DeliveryAcceptancePreview({
  analysis,
  storyId,
  standaloneTitle,
}: {
  analysis: LiveDeliveryPreview;
  storyId: string | null;
  standaloneTitle?: string;
}) {
  const [expanded, setExpanded] = useState(!!standaloneTitle);
  const flows = analysis.acceptanceFlows;
  if (!flows) return null;
  const visible = storyId ? flows.filter(({ id }) => id === storyId) : flows;
  return (
    <details
      open={expanded}
      onToggle={(event) => setExpanded(event.currentTarget.open)}
      className={`m-2 overflow-auto rounded-md border border-border bg-surface px-3 py-2 text-xs ${standaloneTitle ? 'min-h-0 flex-1' : 'max-h-[40%] shrink-0'}`}
    >
      <summary className="cursor-pointer font-medium">
        Bruno 已编译验收步骤 · {visible.length} 个流
      </summary>
      {expanded &&
        (visible.length ? (
          <ul className="mt-2 space-y-2">
            {visible.map(({ id, steps }) => (
              <li key={id}>
                <h3 className="font-medium wrap-anywhere">
                  {standaloneTitle ??
                    analysis.storyFlows.find(({ storyId }) => storyId === id)
                      ?.title ??
                    id}
                </h3>
                <ol className="mt-1 divide-y divide-border">
                  {steps.map(({ ref, method, path, status, ...details }) => (
                    <li key={ref} className="py-1">
                      <details>
                        <summary className="cursor-pointer wrap-anywhere">
                          <code>
                            {method} {path}
                          </code>{' '}
                          · HTTP {status}
                        </summary>
                        <pre
                          tabIndex={0}
                          className="mt-1 overflow-auto rounded bg-muted p-2"
                        >
                          <code>
                            {JSON.stringify({ ref, ...details }, null, 2)}
                          </code>
                        </pre>
                      </details>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-muted-foreground">没有可执行的已编译步骤。</p>
        ))}
    </details>
  );
}
