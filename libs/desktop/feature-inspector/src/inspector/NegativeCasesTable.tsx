import type { ReactNode } from 'react';
import {
  groupRouteNegativeCases,
  type RouteNegativeCase,
} from '@evidence/acceptance-compiler';
import type { CallReceipt } from '@evidence/desktop-contracts/chainDebug';
import { Badge, Button } from '@evidence/desktop-ui-kit';

export function NegativeCasesTable({
  cases,
  receipts,
  busy,
  onRun,
  renderReceipt,
}: {
  cases: readonly RouteNegativeCase[];
  receipts?: Readonly<Record<string, CallReceipt>>;
  busy: boolean;
  onRun: (ids: readonly string[]) => void;
  renderReceipt: (receipt: CallReceipt) => ReactNode;
}) {
  if (!cases.length)
    return <p className="text-muted-foreground">此步骤没有负向用例。</p>;
  const groups = groupRouteNegativeCases(cases);
  return (
    <>
      <Button
        size="xs"
        variant="outline"
        className="self-end"
        disabled={busy}
        onClick={() =>
          onRun(groups.flatMap(({ items }) => items.map(({ id }) => id)))
        }
      >
        ▶ 运行全部
      </Button>
      {groups.map(({ status, label, items }) => (
        <section
          key={status}
          aria-label={label}
          className="flex flex-col gap-2"
        >
          <h3 className="font-semibold">{label}</h3>
          <ul className="flex flex-col gap-2">
            {items.map((item) => {
              const receipt = receipts?.[item.id];
              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 rounded-md border border-border bg-surface p-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Badge
                        variant={
                          item.origin === 'derived' ? 'outline' : 'warning'
                        }
                      >
                        {item.origin === 'derived' ? '自动派生' : '规则反例'}
                      </Badge>
                      <p className="mt-1 font-medium wrap-anywhere">
                        {item.title}
                      </p>
                      <p className="wrap-anywhere text-muted-foreground">
                        {item.actingRoleLabel} · 预期 {item.status}{' '}
                        {item.responseBody.code}
                      </p>
                    </div>
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onRun([item.id])}
                    >
                      {receipt ? '↻ 重跑' : '▶ 运行'}
                    </Button>
                  </div>
                  {receipt && renderReceipt(receipt)}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
