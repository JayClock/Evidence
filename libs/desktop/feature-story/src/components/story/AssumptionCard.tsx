import { Badge, Button, cn } from '@evidence/desktop-ui-kit';
import type { Assumption } from '@evidence/schema';

export function AssumptionCard({
  assumption,
  disabled,
  changed,
  onResolve,
  onDiscuss,
}: {
  assumption: Assumption;
  disabled?: boolean;
  changed?: boolean;
  onResolve?: (action: 'confirm' | 'reopen') => void;
  onDiscuss?: () => void;
}) {
  const pending = assumption.status === 'ai_assumed';
  const current = assumption.alternatives.find(
    ({ label }) => label === assumption.currentChoice,
  );
  return (
    <article
      tabIndex={-1}
      data-assumption-card
      data-pending={pending}
      data-assumption-id={assumption.id}
      className={cn(
        'flex flex-col gap-2 rounded-lg border p-3',
        pending
          ? 'border-warning-border bg-warning-subtle'
          : 'border-border bg-surface',
      )}
    >
      <div className="flex flex-wrap items-baseline gap-1.5">
        <h4 className="min-w-0 flex-1 font-semibold">{assumption.summary}</h4>
        {pending && <Badge variant="warning">待确认（发版卡口）</Badge>}
        {changed && !pending && <span className="text-success">本轮更新</span>}
      </div>
      <p>
        {pending
          ? '当前口径'
          : assumption.status === 'dismissed'
            ? '已搁置'
            : '已拍板'}{' '}
        · {assumption.currentChoice}
      </p>
      {current && (
        <p className="text-xs text-muted-foreground">
          {current.businessEffect}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{assumption.rationale}</p>
      <div className="flex flex-wrap gap-1.5 *:touch-target">
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={disabled || !onResolve}
          onClick={() => onResolve?.(pending ? 'confirm' : 'reopen')}
        >
          {pending ? '沿用当前口径' : '重新审阅'}
        </Button>
        {pending && onDiscuss && (
          <Button type="button" size="xs" variant="outline" onClick={onDiscuss}>
            补充意图
          </Button>
        )}
      </div>
    </article>
  );
}
