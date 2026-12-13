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
  const [override, setOverride] = useState('');
  const pending = assumption.status === 'ai_assumed';
  const recommended = assumption.alternatives.find(
    ({ label }) => label === assumption.currentChoice,
  );
  const alternatives = assumption.alternatives.filter(
    ({ label }) => label !== assumption.currentChoice,
  );
  const actionsDisabled = disabled || !onResolve;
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
          <span className="text-muted-foreground">阻塞交付</span>
        )}
        {changed && !pending && <span className="text-success">本轮更新</span>}
      </div>
      {pending ? (
        <div
          role="group"
          aria-label="选择业务口径"
          className="flex flex-wrap gap-1.5"
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-auto max-w-full flex-col items-start gap-0.5 rounded-2xl border-primary/40 px-3 py-1.5 text-start whitespace-normal"
            disabled={actionsDisabled}
            onClick={() =>
              onResolve?.({ id: assumption.id, action: 'confirm' })
            }
          >
            <span>确认当前口径 · {assumption.currentChoice}</span>
            {recommended && (
              <span className="text-xs font-normal text-muted-foreground">
                {recommended.businessEffect}
              </span>
            )}
          </Button>
          {alternatives.map(({ id, label, businessEffect }) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant="outline"
              className="h-auto max-w-full flex-col items-start gap-0.5 rounded-2xl px-3 py-1.5 text-start whitespace-normal"
              disabled={actionsDisabled || !canRewrite}
              onClick={() =>
                onResolve?.({
                  id: assumption.id,
                  action: 'select_alternative',
                  alternativeId: id,
                })
              }
            >
              <span>{label}</span>
              <span className="text-xs font-normal text-muted-foreground">
                {businessEffect}
              </span>
            </Button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">当前口径 · {assumption.currentChoice}</p>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={actionsDisabled}
            onClick={() => onResolve?.({ id: assumption.id, action: 'reopen' })}
          >
            重新审阅
          </Button>
        </div>
      )}
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">依据说明</summary>
        <p className="mt-1.5">{assumption.rationale}</p>
      </details>
      {pending && canRewrite && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">填写其他口径</summary>
          <form
            className="mt-1.5 flex flex-wrap items-center gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              const choice = override.trim();
              if (choice && !actionsDisabled)
                onResolve?.({ id: assumption.id, action: 'override', choice });
            }}
          >
            <Input
              aria-label="其他业务口径"
              className="min-w-40 flex-1"
              value={override}
              maxLength={500}
              disabled={actionsDisabled}
              onChange={(event) => setOverride(event.currentTarget.value)}
            />
            <Button
              type="submit"
              size="xs"
              variant="outline"
              disabled={actionsDisabled || !override.trim()}
            >
              按新口径修订
            </Button>
          </form>
        </details>
      )}
    </article>
  );
}
