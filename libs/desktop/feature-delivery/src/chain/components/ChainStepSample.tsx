import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { Badge, Button, httpMethodStyle } from '@evidence/desktop-ui-kit';
import { ChainCopy, ChainJson } from './ChainRailContent';

export function ChainStepSample({
  target,
  flowId,
  analysis,
  revision,
  onOpenPositive,
}: {
  target: ChainStepOpenIntent;
  flowId?: string;
  analysis: LiveDeliveryPreview | null;
  revision: number;
  onOpenPositive: () => void;
}) {
  const current = analysis?.revision === revision ? analysis : undefined;
  const route =
    current?.reviewRoutes.find(({ id }) => id === target.routeId) ??
    current?.candidateRoutes.find(({ id }) => id === target.routeId);
  const compiled = current?.acceptanceFlows
    ?.find(({ id }) => id === flowId)
    ?.steps.find(
      ({ ref, method, path }) =>
        ref === target.stepRef &&
        method === route?.method &&
        path === route.path,
    );
  const example = route?.examples.find(({ label }) => label === target.stepRef);
  const hasBody = route && route.method !== 'GET' && route.method !== 'DELETE';
  const inputs = compiled?.inputs ?? example?.requestBody;
  const body =
    hasBody && inputs
      ? Object.fromEntries(
          route.fields
            .filter(({ name }) => Object.hasOwn(inputs, name))
            .map(({ name }) => [name, inputs[name]]),
        )
      : undefined;
  return (
    <section
      aria-label="请求与响应示例"
      className="min-h-0 flex-1 overflow-auto p-3 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">请求与响应示例</h2>
        <Badge variant="outline">示例 · 未执行</Badge>
        {current && (
          <span className="tabular-nums text-muted-foreground">
            投影版本 {revision}
          </span>
        )}
        <Button
          className="ml-auto"
          size="xs"
          disabled={!!current && !route}
          onClick={onOpenPositive}
        >
          正向联调
        </Button>
      </div>
      {!current ? (
        <p role="status" className="mt-2 text-muted-foreground">
          示例投影已过期，请返回契约重新打开。
        </p>
      ) : !route ? (
        <p role="status" className="mt-2 text-muted-foreground">
          此步暂无可用契约。
        </p>
      ) : (
        <div className="mt-2 grid gap-3 wrap-anywhere">
          <p>
            <Badge style={httpMethodStyle(route.method)}>{route.method}</Badge>{' '}
            <code>
              {compiled?.navigation.kind === 'entry'
                ? compiled.navigation.path
                : route.path}
            </code>
          </p>
          {Object.entries(route.parameterEntityRefs).map(([name, ref]) => (
            <p key={name}>
              路径参数 · <code>{name}</code> ·{' '}
              {compiled?.parameters?.[name] ?? ref}
            </p>
          ))}
          {route.pagination && route.pagination.style !== 'none' && (
            <p>
              查询参数 · <code>{route.pagination.style}</code> /{' '}
              <code>limit</code>
            </p>
          )}
          {hasBody ? (
            <SampleData title="请求体" value={body} />
          ) : (
            <p>无请求体</p>
          )}
          <SampleData
            title="响应示例"
            status={compiled?.status ?? example?.expectedStatus}
            value={example?.responseBody}
          />
        </div>
      )}
    </section>
  );
}

function SampleData({
  title,
  status,
  value,
}: {
  title: string;
  status?: number;
  value?: unknown;
}) {
  return (
    <section className="grid gap-1">
      <div className="flex items-center justify-between">
        <h3 className="font-medium tabular-nums">
          {title}
          {status === undefined ? '' : ` · 预期 HTTP ${status}`}
        </h3>
        <ChainCopy label={`复制${title}`} value={value} />
      </div>
      {value === undefined ? (
        <p className="text-muted-foreground">缺少示例</p>
      ) : (
        <ChainJson value={value} />
      )}
    </section>
  );
}
