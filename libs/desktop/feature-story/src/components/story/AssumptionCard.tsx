import { useState } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import {
  Badge,
  Button,
  DisclosureContent,
  Input,
  cn,
} from '@evidence/desktop-ui-kit';
import type { Assumption, AssumptionResolution } from '@evidence/schema';

export function AssumptionCard({
  assumption,
  disabled,
  canRewrite,
  changed,
  revising,
  revised,
  onResolve,
}: {
  assumption: Assumption;
  disabled?: boolean;
  canRewrite?: boolean;
  changed?: boolean;
  revising?: boolean;
  revised?: boolean;
  onResolve?: (resolution: AssumptionResolution) => void;
}) {
  const [override, setOverride] = useState('');
  const pending = assumption.status === 'ai_assumed';
  const dismissed = assumption.status === 'dismissed';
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
      className={`flex flex-col gap-2 rounded-lg border p-3 transition-[background-color,border-color] duration-(--duration-state) ${pending ? 'border-warning-border bg-warning-subtle' : 'border-border bg-surface'}`}
    >
      <div className="flex flex-wrap items-baseline gap-1.5">
        <h4 className="min-w-0 flex-1 font-semibold">{assumption.summary}</h4>
        {pending && <Badge variant="warning">待确认（发版卡口）</Badge>}
        {changed && !pending && !revised && !revising && (
          <span className="text-success">本轮更新</span>
        )}
      </div>
      <div role="status" className="empty:sr-only">
        {revising ? (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <LoaderCircle
              aria-hidden="true"
              className="size-3.5 motion-safe:animate-spin"
            />
            AI 正在按新口径修订单据与规则…
          </span>
        ) : revised && assumption.status === 'user_overridden' ? (
          <Badge
            variant="outline"
            className="border-success-border bg-success-subtle text-success"
          >
            本轮已按新口径更新
          </Badge>
        ) : null}
      </div>
      <div
        role="group"
        aria-label={pending ? '选择业务口径' : '当前业务口径'}
        className="flex flex-wrap items-start gap-1.5"
      >
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={cn(
            'h-auto max-w-full flex-col items-start gap-0.5 rounded-2xl px-3 py-1.5 text-start whitespace-normal',
            pending
              ? 'border-primary/40'
              : 'cursor-default border-success-border bg-success-subtle text-success hover:border-success-border hover:bg-success-subtle',
          )}
          disabled={pending && actionsDisabled}
          aria-disabled={!pending || undefined}
          onClick={() => {
            if (pending) onResolve?.({ id: assumption.id, action: 'confirm' });
          }}
        >
          <span className="flex items-center gap-1">
            {!pending && !dismissed && (
              <Check aria-hidden="true" className="size-3" />
            )}
            {pending ? '确认当前口径' : dismissed ? '已搁置' : '已拍板'} ·{' '}
            {assumption.currentChoice}
          </span>
          {recommended && (
            <span className="text-xs font-normal text-muted-foreground">
              {recommended.businessEffect}
            </span>
          )}
        </Button>
        {pending &&
          alternatives.map(({ id, label, businessEffect }) => (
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
        {!pending && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={actionsDisabled}
            onClick={() => onResolve?.({ id: assumption.id, action: 'reopen' })}
          >
            重新审阅
          </Button>
        )}
      </div>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">依据说明</summary>
        <p className="mt-1.5">{assumption.rationale}</p>
      </details>
      <DisclosureContent open={pending && !!canRewrite} unmount>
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
      </DisclosureContent>
    </article>
  );
}
