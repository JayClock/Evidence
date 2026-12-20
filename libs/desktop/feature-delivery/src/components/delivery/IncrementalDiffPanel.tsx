import type { ModelDiff } from '@evidence/model-core';
import { useState, type ReactNode } from 'react';
import { Badge, Button } from '@evidence/desktop-ui-kit';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { routeFindings } from '../../model/buildFlowReviewTree';
import { DeliveryCopyButton } from './DeliveryCopyButton';

function changeKind(id: string): '已删除' | '变更' | '新增' {
  if (id === 'endpoint-added') return '新增';
  if (/^api-(path-)?removed-/.test(id)) return '已删除';
  return '变更';
}

const operation = (method: string | undefined, path: string | undefined) =>
  method && path ? `${method.toUpperCase()} ${path}` : undefined;

export const IncrementalDiffPanel = ({
  analysis,
  modelDiff,
  stale,
  heading,
  onFocusEntity,
}: {
  analysis: LiveDeliveryPreview;
  modelDiff?: ModelDiff;
  stale: boolean;
  heading?: ReactNode;
  onFocusEntity?: (entityRef: string) => void;
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const { diff } = analysis;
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
    ({ code, issueId }) => code !== 'API_ALIGNED' && !ownedIssues.has(issueId),
  );
  const routeIssues = analysis.issues.filter(({ issueId }) =>
    ownedIssues.has(issueId),
  );

  const groups = modelDiff && [
    { label: '业务边界', items: modelDiff.contexts },
    { label: '业务对象', items: modelDiff.entities },
    { label: '业务关系', items: modelDiff.relationships },
    { label: '业务规则', items: modelDiff.rules },
    { label: '故事与流程', items: modelDiff.stories },
  ];
  const modelChanges = groups?.flatMap(({ label, items }) =>
    items.flatMap((item) =>
      item.changeType === 'unchanged'
        ? []
        : [
            {
              id: item.id,
              name: 'title' in item ? item.title : item.label,
              category: label,
              change: { added: '新增', removed: '删除', modified: '修改' }[
                item.changeType
              ],
              fields: item.fields,
            },
          ],
    ),
  );
  return (
    <section
      aria-label="API 增量变更"
      className="flex min-h-0 flex-1 flex-col text-xs [overflow-wrap:anywhere]"
    >
      <header className="flex shrink-0 flex-wrap items-start justify-between gap-2 border-b border-border px-5 py-4 pe-12">
        {heading}
        <DeliveryCopyButton
          label="复制 Markdown 变更日志"
          success="已复制变更日志"
          getText={
            stale || diff === null ? undefined : () => analysis.changeLog
          }
        />
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-5">
        {diff ? (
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
        ) : (
          <p>当前模型与会话基线无法比较。</p>
        )}
        <p className="text-[11px] text-muted-foreground">
          基线摘要{' '}
          <code>{analysis.baseModelDigest?.slice(0, 20) ?? '不可用'}</code> →
          当前 <code>{analysis.modelDigest.slice(0, 20)}</code>
        </p>
        {modelChanges && (
          <section aria-label="会话模型变更" className="grid gap-2">
            <h3 className="font-semibold">会话模型变更</h3>
            {modelChanges.length ? (
              <ul className="divide-y divide-border rounded-md border border-border">
                {modelChanges.map(({ id, name, category, change, fields }) => (
                  <li
                    key={`${category}:${id}`}
                    className="flex flex-wrap items-baseline gap-x-2 px-3 py-2"
                  >
                    <Badge variant="outline">{change}</Badge>
                    <span className="text-muted-foreground">{category}</span>
                    <strong className="font-medium">{name}</strong>
                    {fields?.length ? (
                      <code className="text-muted-foreground">
                        {fields.join('、')}
                      </code>
                    ) : null}
                  </li>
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
            检测到破坏性变更，请确认调用方方案；当前未授权发布。
          </p>
        ) : null}
        {diff === null ? null : diff.changes.length === 0 ? (
          <p>无契约兼容性变更</p>
        ) : (
          changes.map(({ change, kind, address }, index) => {
            const ref =
              routes.get(address)?.entityRef ?? previousTargets.get(address);
            return (
              <article
                key={`${change.id}:${index}`}
                className="flex flex-col gap-1.5 rounded-md border border-border bg-background p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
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
                  {ref && onFocusEntity ? (
                    <Button
                      size="xs"
                      variant="ghost"
                      type="button"
                      disabled={stale}
                      onClick={() => onFocusEntity(ref)}
                      aria-label={`定位模型：${ref}`}
                    >
                      定位模型 <span aria-hidden="true">→</span>
                    </Button>
                  ) : null}
                </div>
                <h3 className="font-semibold">
                  <code>{address ?? change.path ?? change.id}</code>
                </h3>
                <p className="text-secondary-foreground">{change.text}</p>
              </article>
            );
          })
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
