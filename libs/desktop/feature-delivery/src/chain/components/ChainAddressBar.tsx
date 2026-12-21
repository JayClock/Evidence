import { ArrowUpRight, UserRound } from 'lucide-react';
import {
  ariaShortcuts,
  Badge,
  Button,
  cn,
  commandKeys,
  httpMethodStyle,
} from '@evidence/desktop-ui-kit';
import type { ChainSession } from '../state/useChainSession';
import { stepsThrough } from '../state/stepsThrough';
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
  const planned = stepsThrough(chain.snapshot?.steps ?? [], step.ref);
  const role = chain.roleOf(step);
  const roleLabel =
    step.allowedRoles.find(({ ref }) => ref === role)?.label ?? '无需角色';
  const address = step.url ? new URL(step.url) : undefined;
  const relation = nav.kind === 'follow-hal' ? nav.rel : 'Location';
  return (
    <div className="flex min-w-0 shrink-0 flex-col gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="flex min-h-9 min-w-0 flex-[1_1_200px] items-center gap-2 rounded-md border border-border bg-background px-2.5">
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
        </div>
        <Button
          type="button"
          size="sm"
          className="ml-auto h-9 shrink-0 px-3.5 font-semibold"
          variant="default"
          disabled={chain.busy}
          title="运行当前步骤"
          aria-keyshortcuts={ariaShortcuts(commandKeys.runChainStep)}
          onClick={() => chain.runTo(step.ref)}
        >
          {chain.runLabel(step)}
        </Button>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3">
        <Button
          type="button"
          size="xs"
          variant="ghost"
          className="min-w-0 px-0.5 font-semibold text-primary"
          title={`当前身份：${roleLabel}`}
          onClick={onIdentity}
        >
          <UserRound aria-hidden="true" className="size-3" />
          <span className="truncate">{roleLabel}</span>
        </Button>
        <span className="tabular-nums text-muted-foreground">
          {planned.length > 0 && `重放范围 ${planned.length} 步`}
        </span>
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
        ) : nav.kind !== 'entry' ? (
          <span className="text-muted-foreground">等待上游链接</span>
        ) : null}
      </div>
    </div>
  );
}
