import type { ReactNode } from 'react';
import { deliveryOccurrenceExample } from '@evidence/acceptance-compiler';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { Badge, Button, httpMethodStyle } from '@evidence/desktop-ui-kit';
import { ChainCopy, ChainJson } from './ChainRailContent';
import { ChainIoSplit } from './ChainIoSplit';

export function ChainStepSample({
  target,
  flowId,
  analysis,
  revision,
  onOpenPositive,
  renderRequestFieldConcept,
}: {
  target: ChainStepOpenIntent;
  flowId?: string;
  analysis: LiveDeliveryPreview | null;
  revision: number;
  onOpenPositive?: () => void;
  renderRequestFieldConcept?: (name: string) => ReactNode;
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
  const example =
    route && deliveryOccurrenceExample(route, flowId ?? null, target.stepRef);
  const path =
    compiled?.navigation.kind === 'entry'
      ? compiled.navigation.path
      : route?.path;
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
      className="flex min-w-0 flex-1 flex-col gap-2.5 text-xs"
    >
      {route && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <p className="flex min-h-9 min-w-0 flex-[1_1_200px] items-center gap-2 rounded-md border border-border bg-background px-2.5">
            <Badge style={httpMethodStyle(route.method)}>{route.method}</Badge>
            <code className="wrap-anywhere">{path}</code>
          </p>
          {onOpenPositive && (
            <Button className="ml-auto h-9" onClick={onOpenPositive}>
              正向联调
            </Button>
          )}
        </div>
      )}
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <h2 className="sr-only">请求与响应示例</h2>
        <Badge variant="outline">示例 · 未执行</Badge>
        {current && (
          <span className="tabular-nums text-muted-foreground">
            投影版本 {revision}
          </span>
        )}
      </div>
      {!current ? (
        <p role="status" className="text-muted-foreground">
          示例投影已过期，请返回契约重新打开。
        </p>
      ) : !route ? (
        <p role="status" className="text-muted-foreground">
          此步暂无可用契约。
        </p>
      ) : (
        <ChainIoSplit
          request={
            <SampleData
              title={hasBody ? '请求体' : '路径与参数'}
              value={body}
              path={hasBody ? undefined : path}
            >
              {body && renderRequestFieldConcept && (
                <div className="mb-1 flex flex-wrap gap-1">
                  {Object.keys(body).map(renderRequestFieldConcept)}
                </div>
              )}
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
            </SampleData>
          }
          response={
            <SampleData
              title="响应示例"
              status={compiled?.status ?? example?.expectedStatus}
              value={example?.responseBody}
            />
          }
        />
      )}
    </section>
  );
}

function SampleData({
  title,
  status,
  path,
  value,
  children,
}: {
  title: string;
  status?: number;
  path?: string;
  value?: unknown;
  children?: ReactNode;
}) {
  return (
    <section className="flex h-full min-w-0 flex-col">
      <div className="flex min-h-9 shrink-0 items-center justify-between border-b border-border bg-background px-2.5">
        <h3 className="font-medium tabular-nums">
          {title}
          {status === undefined ? '' : ` · 预期 HTTP ${status}`}
        </h3>
        <ChainCopy
          label={`复制${title}`}
          value={path ?? value}
          raw={path !== undefined}
        />
      </div>
      <div
        data-concept-scroll={
          title === '响应示例' ? 'sample-response' : 'sample-request'
        }
        className="min-h-0 flex-1 overflow-y-auto p-2.5"
      >
        {path && <code className="wrap-anywhere">{path}</code>}
        {children}
        {value !== undefined ? (
          <ChainJson value={value} label={`${title} JSON`} />
        ) : !path ? (
          <p className="text-muted-foreground">缺少示例</p>
        ) : null}
      </div>
    </section>
  );
}
