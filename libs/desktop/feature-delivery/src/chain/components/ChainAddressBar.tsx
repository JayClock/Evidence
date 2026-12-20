import { ArrowUpRight, UserRound } from 'lucide-react';
import { Badge, Button, cn, httpMethodStyle } from '@evidence/desktop-ui-kit';
import type { ChainSession } from '../state/useChainSession';
import type { ChainStep, EntityLabel } from './ChainRailContent';

export function ChainAddressBar({
  step,
  entityLabel,
  onIdentity,
  chain,
}: {
  chain: Pick<
    ChainSession,
    'snapshot' | 'roleOf' | 'busy' | 'runTo' | 'runLabel' | 'focusStep'
  >;
  step: ChainStep;
  entityLabel: EntityLabel;
  onIdentity: () => void;
}) {
  const nav = step.navigation;
  const parent =
    nav.kind === 'entry'
      ? undefined
      : chain.snapshot?.steps.find(({ ref }) => ref === nav.fromStepRef);
  const parentLabel =
    parent && `${parent.method} ${entityLabel(parent.entityId)}`;
  const role = chain.roleOf(step);
  const roleLabel =
    step.allowedRoles.find(({ ref }) => ref === role)?.label ?? '无需角色';
  const address = step.url ? new URL(step.url) : undefined;
  const relation = nav.kind === 'follow-hal' ? nav.rel : 'Location';
  return (
    <div className="flex min-w-0 shrink-0 flex-col gap-1.5">
      <div className="flex min-w-0 items-center gap-1.5 rounded-md border border-dev-border bg-surface p-1.5">
        <Badge style={httpMethodStyle(step.method)}>{step.method}</Badge>
        <code
          className="min-w-0 flex-1 overflow-x-auto py-1 whitespace-nowrap"
          aria-label="请求 URL"
          title={address ? address.origin + address.pathname : step.path}
          tabIndex={0}
        >
          {step.path.split(/(\{[^}]+\})/g).map((part, index) => {
            const variable =
              part.startsWith('{') && step.variables[part.slice(1, -1)];
            return variable ? (
              <span
                key={index}
                className="rounded bg-dev-accent/10 px-1 font-semibold text-dev-accent"
                title={`${part} ← ${variable.capture} ${variable.path ?? ''}`}
              >
                {variable.value === undefined ? part : String(variable.value)}
              </span>
            ) : (
              part
            );
          })}
          {address?.search}
        </code>
        <Button
          type="button"
          size="xs"
          className="shrink-0"
          variant="default"
          disabled={chain.busy}
          title="运行当前步骤（⌘/Ctrl+Enter）"
          aria-keyshortcuts="Meta+Enter Control+Enter"
          onClick={() => chain.runTo(step.ref)}
        >
          {chain.runLabel(step)}
        </Button>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-1.5">
        {parent ? (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            className="min-w-0"
            title={`来源接口：${parentLabel} · ${relation}${step.url ? '（就绪）' : '（等待上游链接）'}`}
            onClick={() => chain.focusStep(parent.ref, parent.entityId)}
          >
            <span
              aria-label={step.url ? '就绪' : '等待上游链接'}
              role="img"
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                step.url ? 'bg-success' : 'bg-warning',
              )}
            />
            <span className="truncate">来源接口：{parentLabel}</span>
            <ArrowUpRight aria-hidden="true" className="size-3" />
          </Button>
        ) : (
          <span className="min-w-0 truncate text-muted-foreground">
            {nav.kind === 'entry' ? '入口请求' : '等待上游链接'}
          </span>
        )}
        <span role="status" className="ml-auto shrink-0 text-muted-foreground">
          {chain.busy ? '运行中' : step.receipt ? '已执行' : '未执行'}
        </span>
        <Button
          type="button"
          size="xs"
          variant="outline"
          className="min-w-0 max-w-[40%]"
          title={`当前身份：${roleLabel}`}
          onClick={onIdentity}
        >
          <UserRound aria-hidden="true" className="size-3" />
          <span className="truncate">{roleLabel}</span>
        </Button>
      </div>
    </div>
  );
}
