import { useState } from 'react';
import { Badge, Button, Input } from '@evidence/desktop-ui-kit';
import type { Assumption, AssumptionResolution } from '@evidence/schema';

export function AssumptionCard({
  assumption,
  disabled,
  canRewrite,
  changed,
  onResolve,
}: {
  assumption: Assumption;
  disabled?: boolean;
  canRewrite?: boolean;
  changed?: boolean;
  onResolve?: (resolution: AssumptionResolution) => void;
}) {
  const [selection, setSelection] = useState<string>();
  const [override, setOverride] = useState('');
  const pending = assumption.status === 'ai_assumed';
  const alternative = assumption.alternatives.find(
    ({ id }) => id === selection,
  );
  return (
    <article
      tabIndex={-1}
      data-assumption-card
      data-pending={pending}
      data-assumption-id={assumption.id}
      className={`space-y-2 rounded-lg border p-3 ${pending ? 'border-warning-border bg-warning-subtle' : 'border-border bg-surface'}`}
    >
      <div className="flex flex-wrap items-baseline gap-1.5">
        <h4 className="min-w-0 flex-1 font-semibold">{assumption.summary}</h4>
        <Badge variant={pending ? 'warning' : 'outline'}>
          {pending
            ? '待拍板'
            : assumption.status === 'dismissed'
              ? '已搁置'
              : '已拍板'}
        </Badge>
        {assumption.impact === 'high' && (
          <span className="text-muted-foreground">影响契约验收</span>
        )}
        {changed && !pending && <span className="text-success">本轮更新</span>}
      </div>
      <p className="font-medium">当前口径 · {assumption.currentChoice}</p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">
          依据{pending && canRewrite ? '与其他口径' : ''}
        </summary>
        <p className="my-1.5">{assumption.rationale}</p>
        {pending && canRewrite && (
          <fieldset className="space-y-1" disabled={disabled || !onResolve}>
            <legend className="sr-only">选择替代口径</legend>
            {assumption.alternatives.map((option) => (
              <label
                key={option.id}
                className="flex cursor-pointer items-start gap-2 rounded-md border border-border bg-background px-2 py-1.5"
              >
                <input
                  type="radio"
                  className="mt-0.5 accent-primary"
                  name={assumption.id}
                  checked={selection === option.id}
                  onChange={() => setSelection(option.id)}
                />
                <span>
                  <strong className="font-medium">{option.label}</strong>
                  <span className="block text-muted-foreground">
                    {option.businessEffect}
                  </span>
                </span>
              </label>
            ))}
            <details>
              <summary className="cursor-pointer text-muted-foreground">
                填写其他口径
              </summary>
              <Input
                aria-label="其他业务口径"
                value={override}
                maxLength={500}
                onChange={(event) => setOverride(event.currentTarget.value)}
              />
            </details>
          </fieldset>
        )}
      </details>
      {alternative && (
        <p className="text-muted-foreground">
          <del>{assumption.currentChoice}</del> → {alternative.label}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {pending ? (
          <Button
            size="xs"
            disabled={disabled || !onResolve}
            onClick={() =>
              onResolve?.({ id: assumption.id, action: 'confirm' })
            }
          >
            确认当前口径
          </Button>
        ) : (
          <Button
            size="xs"
            variant="outline"
            disabled={disabled || !onResolve}
            onClick={() => onResolve?.({ id: assumption.id, action: 'reopen' })}
          >
            重新审阅
          </Button>
        )}
        {(alternative || override.trim()) && (
          <Button
            size="xs"
            variant="outline"
            disabled={disabled || !onResolve || !canRewrite}
            onClick={() => {
              if (override.trim())
                onResolve?.({
                  id: assumption.id,
                  action: 'override',
                  choice: override.trim(),
                });
              else if (alternative)
                onResolve?.({
                  id: assumption.id,
                  action: 'select_alternative',
                  alternativeId: alternative.id,
                });
            }}
          >
            按新口径修订
          </Button>
        )}
      </div>
    </article>
  );
}
