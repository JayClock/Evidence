import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  ToggleGroup,
  ToggleGroupItem,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
} from '@evidence/desktop-ui-kit';
import type { CallReceipt } from '@evidence/desktop-contracts/chainDebug';
import {
  ChainCopy,
  ChainJson,
  ChainVariables,
  displayValue,
} from './ChainRailContent';

import type { ChainRunReport, ChainRunRow } from '../state/useChainSession';

const filters = [
  ['all', '全部'],
  ['blocked', '阻断'],
  ['passed', '通过'],
  ['pending', '未运行'],
] as const;
type Filter = (typeof filters)[number][0];

function rowStatus(
  row: ChainRunRow,
  stop?: ChainRunReport['stop'],
): Exclude<Filter, 'all'> {
  if (stop?.stepRef === row.ref || row.receipt?.passed === false)
    return 'blocked';
  return row.receipt?.passed ? 'passed' : 'pending';
}

function RunReceipts({
  report,
  onLocate,
  onRetry,
  onDiagnostics,
}: {
  report: ChainRunReport;
  onLocate?: (ref: string, entityId: string) => void;
  onRetry?: () => void;
  onDiagnostics?: (ref: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>(report.stop ? 'blocked' : 'all');
  const counts = { all: report.rows.length, blocked: 0, passed: 0, pending: 0 };
  const visible = report.rows.filter((row) => {
    const status = rowStatus(row, report.stop);
    counts[status]++;
    return filter === 'all' || filter === status;
  });
  const target = report.rows.find(({ ref }) => ref === report.targetRef);
  const blocked = report.stop;
  return (
    <div className="grid gap-1.5">
      <p className="wrap-anywhere text-muted-foreground">
        原目标 {target ? `${target.method} ${target.path}` : report.targetRef} ·
        投影版本 {report.revision}
      </p>
      {blocked && (
        <div role="status" className="flex flex-wrap items-center gap-1.5">
          <p className="wrap-anywhere text-destructive">
            {blocked.kind === 'preflight'
              ? '预检阻断'
              : blocked.resultUnknown
                ? '未确认执行结果'
                : '验收阻断'}{' '}
            · {blocked.message}
          </p>
          {onDiagnostics && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => onDiagnostics(blocked.stepRef)}
            >
              定位诊断
            </Button>
          )}
          {onRetry && (
            <Button size="xs" onClick={onRetry}>
              重跑原目标
            </Button>
          )}
        </div>
      )}
      <ToggleGroup
        type="single"
        value={filter}
        aria-label="筛选步骤回执"
        className="flex-wrap pointer-coarse:max-w-full *:touch-target"
        onValueChange={(next) => {
          if (next) setFilter(next as Filter);
        }}
      >
        {filters.map(([value, label]) => (
          <ToggleGroupItem key={value} value={value}>
            {label} {counts[value]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Table aria-label="步骤回执">
        <TableHeader>
          <TableRow>
            <TableHead scope="col">步骤</TableHead>
            <TableHead scope="col">结果</TableHead>
            <TableHead scope="col">HTTP / 耗时</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visible.map((row) => {
            const status = rowStatus(row, blocked);
            return (
              <TableRow key={row.ref}>
                <TableCell>
                  <button
                    type="button"
                    className="text-left text-primary underline underline-offset-2"
                    disabled={!onLocate}
                    onClick={() => onLocate?.(row.ref, row.entityId)}
                  >
                    {row.method} {row.path}
                  </button>
                </TableCell>
                <TableCell>
                  {filters.find(([id]) => id === status)?.[1]}
                  {row.reused && ' · 沿用回执'}
                </TableCell>
                <TableCell>
                  {row.receipt &&
                    `${row.receipt.status ?? '未收到响应'} · ${row.receipt.durationMs} ms`}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {!visible.length && (
        <p className="text-muted-foreground">没有匹配的步骤。</p>
      )}
    </div>
  );
}

const pane = 'min-h-0 min-w-0 flex-1 overflow-y-auto p-2.5';

export function ChainResponseDock({
  receipt,
  busy = false,
  localSimulation,
  onViewSample,
  fill = true,
  report,
  onLocate,
  onRetry,
  onDiagnostics,
  onCapture,
  capturePaths,
  selectedTab,
  onTabChange,
}: {
  receipt?: CallReceipt;
  busy?: boolean;
  localSimulation?: boolean;
  onViewSample?: () => void;
  fill?: boolean;
  report?: ChainRunReport;
  onLocate?: (ref: string, entityId: string) => void;
  onRetry?: () => void;
  onDiagnostics?: (ref: string) => void;
  onCapture?: () => void;
  capturePaths?: Readonly<Record<string, string>>;
  selectedTab?: string;
  onTabChange?: (tab: string) => void;
}) {
  const stopId = report?.stop?.reveal ? report.id : undefined;
  const [selection, setSelection] = useState({
    stopId,
    tab: stopId ? 'receipts' : 'body',
  });
  const tab =
    selectedTab ??
    (selection.stopId === stopId
      ? selection.tab
      : stopId
        ? 'receipts'
        : selection.tab);
  const assertions = receipt?.assertions ?? [];
  const failures = assertions.filter(({ passed }) => !passed).length;
  const drift = receipt?.driftIssues ?? [];
  const checked =
    drift.length > 0 || assertions.some(({ path }) => path.endsWith('schema'));
  const captures = Object.entries(receipt?.captures ?? {});
  return (
    <Tabs
      value={tab}
      onValueChange={onTabChange ?? ((tab) => setSelection({ stopId, tab }))}
      className={cn('flex min-w-0 flex-col bg-surface', fill && 'h-full')}
    >
      <div className="flex min-w-0 shrink-0 items-center min-h-[34px] flex-wrap justify-between gap-x-2.5 border-b border-border px-2.5 py-1">
        <div
          role="status"
          className="flex min-w-0 flex-wrap items-center gap-1"
        >
          {receipt ? (
            <>
              <Badge variant="outline">
                {receipt.status ?? '未收到响应'} · {receipt.durationMs} ms
              </Badge>
              <Badge variant={receipt.passed ? 'success' : 'destructive'}>
                {receipt.passed
                  ? localSimulation
                    ? '模拟通过'
                    : '验收通过'
                  : receipt.status === undefined
                    ? receipt.resultUnknown
                      ? '结果未知'
                      : '调用失败'
                    : '断言未通过'}
              </Badge>
              <Badge
                variant={
                  drift.length ? 'warning' : checked ? 'success' : 'outline'
                }
              >
                OpenAPI 3.1 ·{' '}
                {drift.length
                  ? `${drift.length} 项漂移`
                  : checked
                    ? '通过'
                    : '未完成校验'}
              </Badge>
            </>
          ) : (
            <span className="text-muted-foreground">
              {report?.stop?.resultUnknown
                ? '结果待核对'
                : busy
                  ? '正在运行…'
                  : '尚未运行'}
            </span>
          )}
        </div>
        {localSimulation !== undefined && (
          <span className="ml-auto text-muted-foreground">
            {localSimulation ? '本地模拟 · 内置 Stub' : '服务实测 · 测试后端'}
          </span>
        )}
      </div>
      <div className="flex min-w-0 shrink-0 items-center justify-between gap-1 border-b border-border bg-background px-2.5">
        <TabsList
          variant="underline"
          aria-label="响应"
          className="min-w-0 shrink gap-2 overflow-x-auto border-0 [&>[role=tab]]:h-[35px] [&>[role=tab]]:shrink-0 [&>[role=tab]]:px-1 [&>[role=tab]]:text-xs [&>[data-state=active]]:font-semibold"
        >
          <TabsTrigger value="body">响应体</TabsTrigger>
          <TabsTrigger value="assertions">
            断言与漂移
            {receipt && (
              <Badge
                variant={
                  failures || !receipt.passed
                    ? 'destructive'
                    : drift.length
                      ? 'warning'
                      : 'outline'
                }
              >
                {assertions.length - failures}/{assertions.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="captures">
            捕获变量{captures.length ? ` (${captures.length})` : ''}
          </TabsTrigger>
          {(report || onLocate) && (
            <TabsTrigger value="receipts">步骤回执</TabsTrigger>
          )}
        </TabsList>
        {tab === 'body' && receipt && (
          <ChainCopy label="复制响应体" value={receipt.body} />
        )}
      </div>
      <TabsContent
        value="body"
        className={pane}
        data-concept-scroll={fill ? 'chain-response-body' : undefined}
      >
        {receipt && receipt.body !== undefined ? (
          <ChainJson value={receipt.body} label="响应体 JSON" />
        ) : (
          <div className="flex flex-col items-center gap-2 px-2 py-4 text-center text-muted-foreground">
            <p
              className={cn(
                'wrap-anywhere',
                receipt?.failureDetails && 'text-destructive',
              )}
            >
              {receipt?.failureDetails ??
                (receipt ? '没有响应体。' : '运行后，在此查看响应和断言。')}
            </p>
            {!receipt && !busy && onViewSample && (
              <Button
                size="xs"
                variant="ghost"
                className="font-semibold text-primary"
                onClick={onViewSample}
              >
                查看契约示例 <ArrowRight aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </TabsContent>
      <TabsContent
        value="assertions"
        className={pane}
        data-concept-scroll={fill ? 'chain-response-assertions' : undefined}
      >
        {receipt?.failureDetails && (
          <p className="mb-2 wrap-anywhere text-destructive">
            {receipt.failureDetails}
          </p>
        )}
        {drift.length > 0 && (
          <ul
            aria-label="OpenAPI 漂移"
            className="mb-2 flex flex-col gap-1 wrap-anywhere text-warning"
          >
            {drift.map(({ path, message }, index) => (
              <li key={index}>
                {path} {message}
              </li>
            ))}
          </ul>
        )}
        {assertions.length ? (
          <ul aria-label="断言结果" className="flex flex-col gap-1">
            {assertions.map(({ path, expected, actual, passed }, index) => (
              <li
                key={index}
                className="flex items-start gap-2 border-b border-border py-1"
              >
                <Badge variant={passed ? 'success' : 'destructive'}>
                  {passed ? '通过' : '失败'}
                </Badge>
                <span className="min-w-0 wrap-anywhere">
                  {path}：预期 {displayValue(expected)}，实际{' '}
                  {displayValue(actual)}
                </span>
              </li>
            ))}
          </ul>
        ) : !receipt?.failureDetails && !drift.length ? (
          <p className="text-muted-foreground">暂无断言结果。</p>
        ) : null}
      </TabsContent>
      <TabsContent
        value="captures"
        className={pane}
        data-concept-scroll={fill ? 'chain-response-captures' : undefined}
      >
        {captures.length ? (
          <ChainVariables
            label="已捕获变量"
            source={!!onCapture}
            rows={captures.map(([name, value]) => ({
              name,
              value,
              source: onCapture && (
                <>
                  {capturePaths?.[name] && <code>{capturePaths[name]}</code>}
                  <Button size="xs" variant="ghost" onClick={onCapture}>
                    定位捕获步骤
                  </Button>
                </>
              ),
            }))}
          />
        ) : (
          <p className="text-muted-foreground">暂无捕获变量。</p>
        )}
      </TabsContent>
      {(report || onLocate) && (
        <TabsContent
          value="receipts"
          className={pane}
          data-concept-scroll={fill ? 'chain-response-receipts' : undefined}
        >
          {report ? (
            <RunReceipts
              key={`${report.id}:${report.stop?.stepRef ?? ''}`}
              report={report}
              onLocate={onLocate}
              onRetry={onRetry}
              onDiagnostics={onDiagnostics}
            />
          ) : (
            <p className="text-muted-foreground">运行后，在此查看步骤回执。</p>
          )}
        </TabsContent>
      )}
    </Tabs>
  );
}
