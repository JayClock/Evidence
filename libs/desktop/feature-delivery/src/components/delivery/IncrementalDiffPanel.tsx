import { sessionChanges } from '../../model/sessionChanges';
import type { ModelDiff } from '@evidence/model-core';
import { useState, type ReactNode } from 'react';
import { Badge, Button } from '@evidence/desktop-ui-kit';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { ChevronRight } from 'lucide-react';
import { routeFindings } from '../../model/buildFlowReviewTree';
import { DeliveryCopyButton } from './DeliveryCopyButton';

function changeKind(id: string): '已删除' | '变更' | '新增' {
  if (id === 'endpoint-added') return '新增';
  if (/^api-(path-)?removed-/.test(id)) return '已删除';
  return '变更';
}

const operation = (method: string | undefined, path: string | undefined) =>
  method && path ? `${method.toUpperCase()} ${path}` : undefined;

type LocateStory = (
  flowId: string,
  stepRef?: string,
  fieldName?: string,
) => void;

const renderValue = (value: unknown, missing: string) =>
  value === undefined
    ? missing
    : typeof value === 'string' && value
      ? value
      : JSON.stringify(value, null, 2);

function ModelChangeRow({
  row: { name, category, change, differences, locations, entityId },
  open,
  actionsDisabled,
  onToggle,
  onLocateStory,
  onFocusEntity,
}: {
  row: ReturnType<typeof sessionChanges>[number];
  open: boolean;
  actionsDisabled: boolean;
  onToggle: () => void;
  onLocateStory?: LocateStory;
  onFocusEntity?: (entityRef: string) => void;
}) {
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2">
        <button
          className="group flex min-h-6 min-w-0 flex-auto items-start gap-2 rounded-sm text-left hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
          type="button"
          aria-expanded={open}
          onClick={onToggle}
        >
          <ChevronRight
            aria-hidden="true"
            className="mt-1 size-4 shrink-0 group-aria-expanded:rotate-90"
          />
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 py-0.5">
            <Badge variant="outline">{change}</Badge>
            <span className="text-muted-foreground">{category}</span>
            <strong className="font-medium">{name}</strong>
          </span>
        </button>
        {open &&
          onLocateStory &&
          locations.map(({ label, flowId, stepRef, fieldName }) => (
            <Button
              key={JSON.stringify([flowId, stepRef, fieldName])}
              className="h-auto min-h-control-xs max-w-full whitespace-normal"
              size="xs"
              variant="outline"
              disabled={actionsDisabled}
              onClick={() => onLocateStory(flowId, stepRef, fieldName)}
            >
              定位到{label}
            </Button>
          ))}
        {open && entityId && onFocusEntity && (
          <Button
            size="xs"
            variant="ghost"
            disabled={actionsDisabled}
            onClick={() => onFocusEntity(entityId)}
          >
            定位模型
          </Button>
        )}
      </div>
      {open && (
        <div className="grid gap-2 pb-3 ps-9 pe-3">
          {differences
            .filter(
              ({ before, after }) =>
                before !== undefined || after !== undefined,
            )
            .map(({ field, before, after }) => (
              <div
                key={field}
                className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-x-2 gap-y-1 rounded-md bg-muted/50 px-2 py-1.5 @lg/delivery-main:grid-cols-[minmax(5rem,auto)_minmax(0,1fr)_auto_minmax(0,1fr)]"
              >
                <strong className="col-span-3 font-medium text-muted-foreground @lg/delivery-main:col-span-1">
                  {field}
                </strong>
                <div>
                  <span className="sr-only">基线</span>
                  <pre className="whitespace-pre-wrap wrap-anywhere">
                    {renderValue(before, '无此项（新增）')}
                  </pre>
                </div>
                <span aria-hidden="true" className="text-muted-foreground">
                  →
                </span>
                <div>
                  <span className="sr-only">当前</span>
                  <pre className="whitespace-pre-wrap wrap-anywhere">
                    {renderValue(after, '已移除')}
                  </pre>
                </div>
              </div>
            ))}
          {!entityId && !locations.length && (
            <span className="text-muted-foreground">
              当前模型没有可定位的故事或实体。
            </span>
          )}
        </div>
      )}
    </li>
  );
}

export const IncrementalDiffPanel = ({
  analysis,
  modelDiff,
  contractBaseline,
  stale,
  heading,
  onFocusEntity,
  onLocateStory,
  expanded,
  onExpandedChange,
  disabled,
}: {
  analysis: LiveDeliveryPreview;
  modelDiff?: ModelDiff;
  contractBaseline?: 'session' | 'published';
  stale: boolean;
  heading?: ReactNode;
  onLocateStory?: LocateStory;
  expanded?: string[];
  onExpandedChange?: (next: string[]) => void;
  disabled?: boolean;
  onFocusEntity?: (entityRef: string) => void;
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const { diff } = analysis;
  const baselineIssue =
    diff === null
      ? analysis.issues.find(
          ({ code }) =>
            code === 'OPENAPI_BASELINE_BLOCKED' ||
            code === 'API_BASELINE_INVALID',
        )
      : undefined;
  const changes = (diff?.changes ?? []).map((change) => ({
    change,
    kind: changeKind(change.id),
    address: operation(change.operation, change.path),
  }));
  const counts = { 已删除: 0, 变更: 0, 新增: 0 };
  for (const { kind } of changes) counts[kind]++;
  const routes = new Map(
    analysis.reviewRoutes.map((route) => [
      operation(route.method, route.path),
      route,
    ]),
  );
  const entityRefs = new Set(
    analysis.reviewRoutes.map(({ entityRef }) => entityRef),
  );
  const previousTargets = new Map(
    analysis.issues.flatMap(({ apiOperation, targetNodeId }) =>
      apiOperation && targetNodeId && entityRefs.has(targetNodeId)
        ? [
            [
              operation(apiOperation.method, apiOperation.path),
              targetNodeId,
            ] as const,
          ]
        : [],
    ),
  );
  const findingsFor = routeFindings(analysis);
  const ownedIssues = new Set(
    analysis.reviewRoutes.flatMap((route) =>
      findingsFor(route).issues.map(({ issueId }) => issueId),
    ),
  );
  const unownedIssues = analysis.issues.filter(
    ({ code, issueId }) =>
      code !== 'API_ALIGNED' &&
      !ownedIssues.has(issueId) &&
      issueId !== baselineIssue?.issueId,
  );
  const routeIssues = analysis.issues.filter(({ issueId }) =>
    ownedIssues.has(issueId),
  );

  const modelChanges =
    modelDiff && sessionChanges(modelDiff, analysis.storyFlows);
  const [localExpanded, setLocalExpanded] = useState<string[]>([]);
  const openRows = expanded ?? localExpanded;
  const toggle = (key: string) => {
    const next = openRows.includes(key)
      ? openRows.filter((id) => id !== key)
      : [...openRows, key];
    setLocalExpanded(next);
    onExpandedChange?.(next);
  };
  const actionsDisabled = disabled || stale;
  return (
    <section
      aria-label="API 增量变更"
      className="flex min-h-0 flex-1 flex-col text-xs [overflow-wrap:anywhere]"
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5 @lg/delivery-main:px-5">
        {heading && <div className="sr-only">{heading}</div>}
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
          <p className="text-sm font-semibold">
            模型变化 {modelChanges?.length ?? '不可用'}
          </p>
          <p>契约变化 {diff?.changes.length ?? '不可用'}</p>
        </div>
        <div className="ms-auto" title="Markdown 仅包含契约变更">
          <DeliveryCopyButton
            size="xs"
            label="复制 Markdown 变更日志"
            success="已复制变更日志"
            getText={
              actionsDisabled || diff === null
                ? undefined
                : () => analysis.changeLog
            }
          />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 py-3 @lg/delivery-main:px-5">
        <dl className="grid gap-x-4 gap-y-1 rounded-md border border-border bg-muted/40 px-3 py-2 @lg/delivery-main:grid-cols-[auto_1fr]">
          <dt className="font-medium">模型基线</dt>
          <dd className="text-muted-foreground">
            {modelDiff ? '会话开始时载入的模型' : '不可用'}
          </dd>
          <dt className="font-medium">契约基线</dt>
          <dd className="text-muted-foreground">
            {baselineIssue
              ? '基线不可用'
              : diff
                ? contractBaseline === 'session'
                  ? '由会话起点模型生成的 OpenAPI'
                  : contractBaseline === 'published'
                    ? '已发布的 OpenAPI'
                    : '当前比较使用的 OpenAPI'
                : analysis.apiSummary.hasBaseline || analysis.baseModelDigest
                  ? '暂无法比较'
                  : '尚无基线'}
            {analysis.baseModelDigest && (
              <code className="ms-2" title={analysis.baseModelDigest}>
                {analysis.baseModelDigest.slice(0, 20)}
              </code>
            )}
          </dd>
          <dt className="font-medium">当前模型</dt>
          <dd className="text-muted-foreground">
            <code title={analysis.modelDigest}>
              {analysis.modelDigest.slice(0, 20)}
            </code>
          </dd>
          <dt className="font-medium">契约兼容性风险</dt>
          <dd>
            {stale ? (
              '待刷新'
            ) : diff ? (
              diff.hasBreakingChanges ? (
                <span className="text-warning">
                  {analysis.apiSummary.breakingChangeCount} 项破坏性变更
                </span>
              ) : (
                '无破坏性变更'
              )
            ) : (
              '尚未评估'
            )}
          </dd>
        </dl>
        {baselineIssue && <p role="alert">{baselineIssue.message}</p>}
        {modelChanges && (
          <section aria-label="会话模型变更">
            <h3 className="sr-only">会话模型变更</h3>
            {modelChanges.length ? (
              <ul className="divide-y divide-border rounded-lg border border-border bg-background">
                {modelChanges.map((row) => (
                  <ModelChangeRow
                    key={row.key}
                    row={row}
                    open={openRows.includes(row.key)}
                    actionsDisabled={actionsDisabled}
                    onToggle={() => toggle(row.key)}
                    onLocateStory={onLocateStory}
                    onFocusEntity={onFocusEntity}
                  />
                ))}
              </ul>
            ) : (
              <p>无业务对象、规则或故事变更。</p>
            )}
          </section>
        )}
        {diff?.hasBreakingChanges ? (
          <p
            role="alert"
            className="rounded bg-warning-subtle p-2 text-warning"
          >
            此次契约变更可能影响现有调用方，请查看下方变化和涉及的接口。
          </p>
        ) : null}
        {diff && (
          <section aria-label="契约变化" className="grid gap-2">
            <h3 className="sr-only">契约变化</h3>
            {changes.length === 0 ? (
              <p>无契约兼容性变更</p>
            ) : (
              <ul className="divide-y divide-border rounded-lg border border-border bg-background">
                {changes.map(({ change, kind, address }, index) => {
                  const route = routes.get(address);
                  const ref = route?.entityRef ?? previousTargets.get(address);
                  return (
                    <li key={`${change.id}:${index}`}>
                      <details open className="group px-3 py-2">
                        <summary className="flex min-h-6 cursor-pointer list-none items-start gap-2 rounded-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                          <ChevronRight
                            aria-hidden="true"
                            className="mt-1 size-4 shrink-0 group-open:rotate-90"
                          />
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 py-0.5">
                            <Badge
                              variant={
                                change.level === 3
                                  ? 'destructive'
                                  : change.level === 2
                                    ? 'warning'
                                    : kind === '新增'
                                      ? 'success'
                                      : 'outline'
                              }
                            >
                              {kind}
                              {change.level >= 2 ? ' · 破坏性' : ''}
                            </Badge>
                            {route && (
                              <strong className="font-medium">
                                {route.entityLabel}
                              </strong>
                            )}
                            <code>{address ?? change.path ?? change.id}</code>
                          </span>
                        </summary>
                        <div className="flex flex-wrap items-center justify-between gap-2 ps-6 pt-1">
                          <p className="text-secondary-foreground">
                            {change.text}
                          </p>
                          {ref && onFocusEntity && (
                            <Button
                              size="xs"
                              variant="ghost"
                              type="button"
                              disabled={actionsDisabled}
                              onClick={() => onFocusEntity(ref)}
                              aria-label={`定位模型：${ref}`}
                            >
                              定位模型 <span aria-hidden="true">→</span>
                            </Button>
                          )}
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(counts) as (keyof typeof counts)[]).map((kind) => (
                <Badge
                  key={kind}
                  variant={
                    kind === '已删除' && counts[kind]
                      ? 'warning'
                      : kind === '新增' && counts[kind]
                        ? 'success'
                        : 'outline'
                  }
                >
                  {kind} {counts[kind]}
                </Badge>
              ))}
            </div>
          </section>
        )}
        {diff ? (
          <details
            onToggle={(event) => setShowDetails(event.currentTarget.open)}
          >
            <summary className="cursor-pointer">完整 OpenAPI 差异</summary>
            {showDetails ? (
              <pre
                role="region"
                aria-label="完整 OpenAPI 差异"
                tabIndex={0}
                className="mt-1 whitespace-pre-wrap wrap-anywhere rounded-md bg-muted p-2"
              >
                <code>{JSON.stringify(diff.details, null, 2)}</code>
              </pre>
            ) : null}
          </details>
        ) : null}
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold">API 覆盖与诊断</h3>
          <p className="text-muted-foreground">
            覆盖率 {(analysis.apiSummary.coverageRatio * 100).toFixed(0)}% ·{' '}
            {analysis.apiSummary.totalRoutes} 条路由
          </p>
          {routeIssues.length ? (
            <details>
              <summary className="cursor-pointer">
                接口诊断 · {routeIssues.length} 项
              </summary>
              <ul className="mt-1 flex flex-col gap-1">
                {routeIssues.map((issue) => (
                  <li key={issue.issueId}>
                    [{issue.severity}] {issue.message} {issue.suggestion}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          <div className="flex flex-col gap-1 rounded-md border border-border bg-background p-3">
            <h4 className="font-semibold">
              无归属诊断 · {unownedIssues.length} 项
            </h4>
            {unownedIssues.length ? (
              <ul className="flex flex-col gap-1">
                {unownedIssues.map((issue) => (
                  <li key={issue.issueId}>
                    [{issue.severity}] {issue.message} {issue.suggestion}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
      </div>
    </section>
  );
};
