import {
  Badge,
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

const pane = 'min-h-0 min-w-0 flex-1 overflow-y-auto p-2';

export function ChainResponseDock({
  receipt,
  busy = false,
  fill = true,
}: {
  receipt?: CallReceipt;
  busy?: boolean;
  fill?: boolean;
}) {
  const assertions = receipt?.assertions ?? [];
  const failures = assertions.filter(({ passed }) => !passed).length;
  const drift = receipt?.driftIssues ?? [];
  const checked =
    drift.length > 0 || assertions.some(({ path }) => path.endsWith('schema'));
  const captures = Object.entries(receipt?.captures ?? {});
  return (
    <Tabs
      defaultValue="body"
      className={cn('flex min-w-0 flex-col bg-surface', fill && 'h-full')}
    >
      <div className="flex min-w-0 shrink-0 items-center justify-between gap-1 border-b border-border px-2 py-1">
        <div
          role="status"
          className="flex min-w-0 flex-wrap items-center gap-1"
        >
          {receipt ? (
            <>
              <Badge
                variant={
                  (receipt.status ?? 0) >= 400 || receipt.status === undefined
                    ? 'destructive'
                    : 'success'
                }
              >
                {receipt.status ?? '未收到响应'} · {receipt.durationMs} ms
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
              {busy ? '正在运行…' : '尚未运行'}
            </span>
          )}
        </div>
        <ChainCopy label="复制响应体" value={receipt?.body} />
      </div>
      <TabsList variant="underline" aria-label="响应" className="px-1">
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
      </TabsList>
      <TabsContent value="body" className={pane}>
        {receipt && receipt.body !== undefined ? (
          <ChainJson value={receipt.body} />
        ) : (
          <p className="text-muted-foreground">
            {receipt?.failureDetails ??
              (receipt ? '没有响应体。' : '运行后在此查看响应。')}
          </p>
        )}
      </TabsContent>
      <TabsContent value="assertions" className={pane}>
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
      <TabsContent value="captures" className={pane}>
        {captures.length ? (
          <ChainVariables
            label="已捕获变量"
            rows={captures.map(([name, value]) => ({ name, value }))}
          />
        ) : (
          <p className="text-muted-foreground">暂无捕获变量。</p>
        )}
      </TabsContent>
    </Tabs>
  );
}
