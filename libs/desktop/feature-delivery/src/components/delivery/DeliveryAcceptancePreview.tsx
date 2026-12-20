import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import { Button } from '@evidence/desktop-ui-kit';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';

export function DeliveryAcceptancePreview({
  analysis,
  storyId,
  standaloneTitle,
  expanded: expandedOverride,
  onExpanded,
  onDebugStep,
}: {
  analysis: LiveDeliveryPreview;
  storyId: string | null;
  standaloneTitle?: string;
  expanded?: boolean;
  onExpanded: (expanded: boolean) => void;
  onDebugStep?: (storyId: string, intent: ChainStepOpenIntent) => void;
}) {
  const expanded = expandedOverride ?? !!standaloneTitle;
  const flows = analysis.acceptanceFlows;
  if (!flows) return null;
  const visible = storyId ? flows.filter(({ id }) => id === storyId) : flows;
  return (
    <details
      open={expanded}
      onToggle={(event) => onExpanded(event.currentTarget.open)}
      className="m-2 rounded-md border border-border bg-surface px-3 py-2 text-xs"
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
                  {steps.map(({ ref, method, path, status, ...details }) => {
                    const target = analysis.storyFlows
                      .find(({ storyId }) => storyId === id)
                      ?.steps.find((step) => step.ref === ref);
                    const routeId = target?.routeId;
                    return (
                      <li key={ref} className="py-1">
                        <details>
                          <summary className="cursor-pointer wrap-anywhere">
                            <code>
                              {method} {path}
                            </code>{' '}
                            · HTTP {status}
                          </summary>
                          {onDebugStep && target && routeId && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                onDebugStep(id, {
                                  mode: 'positive',
                                  stepRef: ref,
                                  sequence: target.sequence,
                                  routeId,
                                })
                              }
                            >
                              打开此步联调
                            </Button>
                          )}
                          <pre
                            tabIndex={0}
                            className="mt-1 whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2"
                          >
                            <code>
                              {JSON.stringify({ ref, ...details }, null, 2)}
                            </code>
                          </pre>
                        </details>
                      </li>
                    );
                  })}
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
