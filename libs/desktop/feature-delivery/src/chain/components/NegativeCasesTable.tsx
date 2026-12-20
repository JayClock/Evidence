import {
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { ChevronRight } from 'lucide-react';
import {
  groupRouteNegativeCases,
  type RouteNegativeCase,
} from '@evidence/acceptance-compiler';
import type { CallReceipt } from '@evidence/desktop-contracts/chainDebug';
import {
  Badge,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';

const filters = [
  ['all', '全部'],
  ['failed', '仅失败'],
  ['rule_counterexample', '规则反例'],
  ['derived', '自动派生'],
] as const;

type Filter = (typeof filters)[number][0];

export interface NegativeCasesView {
  filter: Filter;
  expandedIds: readonly string[];
}

function verdict(receipt?: CallReceipt) {
  return !receipt ? 'pending' : receipt.passed ? 'passed' : 'failed';
}

export function NegativeCasesTable({
  cases,
  initialCaseId,
  view,
  onViewChange,
  receipts,
  busy,
  onRun,
  renderReceipt,
}: {
  cases: readonly RouteNegativeCase[];
  initialCaseId?: string;
  view?: NegativeCasesView;
  onViewChange?: Dispatch<SetStateAction<NegativeCasesView>>;
  receipts?: Readonly<Record<string, CallReceipt>>;
  busy: boolean;
  onRun: (
    ids: readonly string[],
    onResult: (id: string, receipt: CallReceipt) => void,
  ) => void;
  renderReceipt: (receipt: CallReceipt) => ReactNode;
}) {
  const [localView, setLocalView] = useState<NegativeCasesView>(() => ({
    filter: 'all',
    expandedIds: initialCaseId ? [initialCaseId] : [],
  }));
  const { filter, expandedIds } = view ?? localView;
  const setView = onViewChange ?? setLocalView;
  if (!cases.length)
    return <p className="text-muted-foreground">此步骤没有负向用例。</p>;

  const counts = { passed: 0, failed: 0, pending: 0 };
  const ordered = groupRouteNegativeCases(cases).flatMap(({ items }) => items);
  const visible = ordered.filter((item) => {
    const status = verdict(receipts?.[item.id]);
    counts[status] += 1;
    return filter === 'all' || filter === status || filter === item.origin;
  });
  const expand = (id: string, open: boolean) =>
    setView((previous) => ({
      ...previous,
      expandedIds: open
        ? [...new Set([...previous.expandedIds, id])]
        : previous.expandedIds.filter((item) => item !== id),
    }));
  function run(ids: readonly string[]) {
    let revealed = false;
    onRun(ids, (id, receipt) => {
      if (receipt.passed || revealed) return;
      revealed = true;
      expand(id, true);
      const origin = cases.find((item) => item.id === id)?.origin;
      setView((previous) => ({
        ...previous,
        filter:
          previous.filter === 'failed' || previous.filter === origin
            ? previous.filter
            : 'all',
      }));
    });
  }
  return (
    <>
      <div className="sticky top-0 z-10 flex min-w-0 flex-col gap-1.5 border-b border-border bg-canvas-dev-bg pb-2">
        <div className="flex min-w-0 items-center justify-between gap-1">
          <div
            role="status"
            aria-label="负向用例统计"
            className="flex flex-wrap gap-1"
          >
            <Badge variant="success">通过 {counts.passed}</Badge>
            <Badge variant={counts.failed ? 'destructive' : 'outline'}>
              失败 {counts.failed}
            </Badge>
            <Badge variant="outline">未跑 {counts.pending}</Badge>
          </div>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={busy}
            onClick={() => run(ordered.map(({ id }) => id))}
          >
            ▶ 运行全部
          </Button>
        </div>
        <ToggleGroup
          type="single"
          aria-label="筛选负向用例"
          value={filter}
          className="max-w-full flex-wrap"
          onValueChange={(value) => {
            if (value)
              setView((previous) => ({ ...previous, filter: value as Filter }));
          }}
        >
          {filters.map(([value, label]) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {visible.length === 0 ? (
        <p className="text-muted-foreground">没有匹配的负向用例。</p>
      ) : (
        <ul aria-label="负向用例列表" className="flex min-w-0 flex-col gap-1">
          {visible.map((item) => {
            const receipt = receipts?.[item.id];
            const open = expandedIds.includes(item.id);
            return (
              <Collapsible
                asChild
                key={item.id}
                open={open}
                onOpenChange={(value) => expand(item.id, value)}
              >
                <li className="min-w-0 rounded-md border border-border bg-surface">
                  <div className="flex min-w-0 items-center gap-1 p-1">
                    <CollapsibleTrigger asChild>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        className="min-w-0 flex-1 shrink justify-start text-foreground"
                        title={item.title}
                      >
                        <ChevronRight
                          aria-hidden="true"
                          className="size-3 in-data-[state=open]:rotate-90"
                        />
                        <span className="min-w-0 flex-1 truncate text-left">
                          {item.title}
                        </span>
                        <Badge
                          variant={
                            item.origin === 'derived' ? 'outline' : 'warning'
                          }
                        >
                          {item.origin === 'derived' ? '自动派生' : '规则反例'}
                        </Badge>
                        <Badge
                          variant={
                            !receipt
                              ? 'outline'
                              : receipt.passed
                                ? 'success'
                                : 'destructive'
                          }
                        >
                          {!receipt ? '未跑' : receipt.passed ? '通过' : '失败'}
                        </Badge>
                      </Button>
                    </CollapsibleTrigger>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      aria-label={`${receipt ? '重跑' : '运行'}：${item.title}`}
                      disabled={busy}
                      onClick={() => run([item.id])}
                    >
                      {receipt ? '↻ 重跑' : '▶ 运行'}
                    </Button>
                  </div>
                  <CollapsibleContent className="min-w-0 border-t border-border">
                    <p className="px-2 py-1.5 wrap-anywhere text-muted-foreground">
                      {item.actingRoleLabel} · 预期 {item.status}{' '}
                      {item.responseBody.code}
                    </p>
                    {!!item.reusedSteps.length && (
                      <p className="px-2 pb-1 wrap-anywhere text-muted-foreground">
                        前置范围{' '}
                        {item.reusedSteps
                          .map(({ method, path }) => `${method} ${path}`)
                          .join(' → ')}
                      </p>
                    )}
                    {open && receipt && renderReceipt(receipt)}
                  </CollapsibleContent>
                </li>
              </Collapsible>
            );
          })}
        </ul>
      )}
    </>
  );
}
