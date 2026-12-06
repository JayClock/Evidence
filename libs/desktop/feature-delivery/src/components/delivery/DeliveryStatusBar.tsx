import { useState } from 'react';
import { deliveryNegativeStats } from '../../model/routeNegativeCases';
import { DeliveryCopyButton } from './DeliveryCopyButton';
import type {
  AcceptanceSyncStatus,
  ContextDeliveryStatus,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@evidence-poc/desktop-ui-kit';
import { IncrementalDiffPanel } from './IncrementalDiffPanel';

function DraftSyncDetails({
  sync,
}: {
  sync: ContextDeliveryStatus | null | undefined;
}) {
  const label =
    sync?.kind === 'synced'
      ? `：${sync.synced} 已同步，${sync.blocked} 阻塞`
      : sync?.kind === 'failed'
        ? '失败'
        : sync?.kind === 'blocked'
          ? '受阻'
          : sync?.kind === 'running'
            ? '生成中'
            : '待同步';
  return (
    <details className="min-w-0 [overflow-wrap:anywhere]">
      <summary className="cursor-pointer rounded-full border border-border bg-muted px-2.5 py-1">
        API 草稿自动同步{label}
      </summary>
      <div className="mt-1 max-h-36 overflow-auto text-secondary-foreground">
        {sync?.kind === 'failed' || sync?.kind === 'blocked' ? (
          <p>{sync.error}</p>
        ) : sync?.kind === 'synced' ? (
          <>
            <p>{sync.directory}</p>
            <ul>
              {sync.contexts.map(({ contextId, status, issues }) => (
                <li key={contextId}>
                  {contextId} ·{' '}
                  {status === 'synced'
                    ? '已同步'
                    : status === 'blocked'
                      ? '阻塞（已有文件保留）'
                      : '无 API'}
                  {issues.length ? (
                    <ul>
                      {issues.map((issue, index) => (
                        <li key={`${index}:${issue}`}>{issue}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>通过检查的业务上下文会自动写入项目目录。</p>
        )}
      </div>
    </details>
  );
}

function AcceptanceSyncDetails({
  acceptance,
}: {
  acceptance: AcceptanceSyncStatus | null | undefined;
}) {
  const label =
    acceptance?.kind === 'synced'
      ? `${acceptance.flows} 已同步`
      : acceptance?.kind === 'failed'
        ? '失败'
        : acceptance?.kind === 'blocked'
          ? '受阻'
          : acceptance?.kind === 'running'
            ? '生成中'
            : acceptance?.kind === 'empty'
              ? '无验收场景'
              : '待同步';
  return (
    <details className="min-w-0 [overflow-wrap:anywhere]">
      <summary className="cursor-pointer rounded-full border border-info-border bg-info-subtle px-2.5 py-1 text-info">
        本地验收用例：{label}
      </summary>
      <p className="mt-1 text-secondary-foreground">
        {acceptance?.kind === 'synced'
          ? `已生成 ${acceptance.flows} 个业务流的本地验收用例。`
          : acceptance?.kind === 'empty'
            ? '没有声明可生成的验收场景。'
            : acceptance?.kind === 'blocked' || acceptance?.kind === 'failed'
              ? acceptance.error
              : '等待当前磁盘模型的投影。'}
      </p>
    </details>
  );
}

export function DeliveryStatusBar({
  analysis,
  stale,
  sync,
  acceptance,
  onFocusEntity,
}: {
  analysis: LiveDeliveryPreview | null;
  stale: boolean;
  sync: ContextDeliveryStatus | null | undefined;
  acceptance: AcceptanceSyncStatus | null | undefined;
  onFocusEntity:
    | ((entityRef: string, lens?: 'engineering') => void)
    | undefined;
}) {
  const [diffOpen, setDiffOpen] = useState(false);
  const current = !stale && analysis !== null;
  const blocked = current
    ? analysis.issues.filter(({ severity }) => severity === 'block').length
    : 0;
  const warnings = current
    ? analysis.issues.filter(({ severity }) => severity === 'warn').length
    : 0;
  const network = current ? analysis.preview.network : undefined;
  const routes =
    network?.nodes.filter(({ kind, pruned }) => kind === 'route' && !pruned) ??
    [];
  const unreachable = routes.filter(({ reachable }) => !reachable);
  const broken =
    network?.prunedEdges.filter(({ brokenByOverlay }) => brokenByOverlay) ?? [];
  const active = new Set(routes.map(({ id }) => id));
  const brokenRef =
    broken.find(
      ({ sourceEntityRef, sourceId }) =>
        sourceEntityRef && active.has(sourceId),
    )?.sourceEntityRef ??
    broken.find(
      ({ targetEntityRef, targetId }) =>
        targetEntityRef && active.has(targetId),
    )?.targetEntityRef ??
    broken[0]?.sourceEntityRef;
  const unreachableRef = unreachable.find(
    ({ entityRef }) => entityRef,
  )?.entityRef;
  const negativeStats = current ? deliveryNegativeStats(analysis) : undefined;
  const fuzz = current ? analysis.preview.fuzzReadiness : undefined;
  const fuzzStatus = fuzz?.ready
    ? '模糊测试就绪'
    : fuzz
      ? '模糊测试未就绪'
      : '模糊测试状态待刷新';
  const diffLabel =
    current && analysis.diff
      ? `${analysis.apiSummary.breakingChangeCount} 项`
      : '—';
  const heading = (
    <div className="flex flex-col gap-1">
      <DialogTitle asChild>
        <h1>会话增量变更</h1>
      </DialogTitle>
      <DialogDescription>
        优先与已发布契约比较；首次发布前使用会话基线。
      </DialogDescription>
    </div>
  );
  return (
    <div className="flex min-h-9 shrink-0 flex-wrap items-start gap-x-3 gap-y-1 border-b border-border bg-surface px-4 py-1.5 text-[11px]">
      <dl className="flex min-h-6 items-center gap-1.5">
        <dt>API 草稿校验</dt>
        <dd>
          <Badge
            variant={
              blocked
                ? 'destructive'
                : warnings
                  ? 'warning'
                  : current
                    ? 'success'
                    : 'secondary'
            }
          >
            {!current
              ? '—'
              : blocked
                ? `${blocked} 项阻断`
                : warnings
                  ? `${warnings} 项警告`
                  : '无 API 阻断'}
          </Badge>
        </dd>
      </dl>
      {network ? (
        <div
          role="group"
          aria-label="接口网连通性"
          className="flex min-h-6 flex-wrap items-center gap-1.5"
        >
          <span>
            可达 {routes.length - unreachable.length}/{routes.length}
          </span>
          {[
            [`断链 ${broken.length}`, brokenRef],
            [`不可达 ${unreachable.length}`, unreachableRef],
          ].map(([label, ref]) =>
            ref && onFocusEntity ? (
              <Button
                key={label}
                type="button"
                variant="outline"
                size="xs"
                aria-label={`${label}，在主画布定位`}
                onClick={() => onFocusEntity(ref, 'engineering')}
              >
                {label} <span aria-hidden="true">↗</span>
              </Button>
            ) : (
              <Badge key={label} variant="outline">
                {label}
              </Badge>
            ),
          )}
        </div>
      ) : null}
      <Dialog open={diffOpen} onOpenChange={setDiffOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            size="xs"
            variant={
              current && analysis.diff?.hasBreakingChanges
                ? 'destructive'
                : 'outline'
            }
            disabled={!analysis}
            className="rounded-full px-2.5"
          >
            会话破坏性变更 · {diffLabel}
            <span aria-hidden="true">↗</span>
          </Button>
        </DialogTrigger>
        <DialogContent className="inset-y-0 right-0 left-auto flex h-dvh max-w-120 translate-x-0 translate-y-0 flex-col rounded-none border-y-0 border-e-0 outline-none motion-safe:data-[state=open]:slide-in-from-right motion-safe:data-[state=open]:zoom-in-100 motion-safe:data-[state=closed]:slide-out-to-right motion-safe:data-[state=closed]:zoom-out-100">
          {analysis ? (
            <IncrementalDiffPanel
              analysis={analysis}
              stale={stale}
              heading={heading}
              {...(onFocusEntity
                ? {
                    onFocusEntity: (ref: string) => {
                      setDiffOpen(false);
                      onFocusEntity(ref);
                    },
                  }
                : {})}
            />
          ) : (
            <div className="flex flex-col gap-3 p-5">
              {heading}
              <p className="text-xs text-muted-foreground">
                暂无增量变更数据。
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <DraftSyncDetails sync={sync} />
      <AcceptanceSyncDetails acceptance={acceptance} />
      {analysis ? (
        <div
          role="group"
          aria-label="接口异常校验状态"
          className="flex min-h-6 flex-wrap items-center gap-1.5"
        >
          <Badge variant="warning">
            业务反例 · {negativeStats?.authored ?? '—'}
          </Badge>
          <Badge variant="info">
            自动派生校验 · {negativeStats?.derived ?? '—'}
          </Badge>
          <Badge
            variant={fuzz?.ready ? 'success' : 'secondary'}
            title={
              fuzz && !fuzz.ready
                ? [
                    !fuzz.errorSchemaDeclared && '缺少 ErrorResponse 声明',
                    !fuzz.badRequestDeclared &&
                      '需要至少一个 POST 接口，且每个 POST 都须声明 400 响应',
                  ]
                    .filter(Boolean)
                    .join('；')
                : undefined
            }
          >
            {fuzzStatus}
          </Badge>
          {fuzz?.ready ? (
            <>
              <code className="rounded bg-muted px-1.5 py-0.5">
                {fuzz.recommendedCommand}
              </code>
              <DeliveryCopyButton
                size="xs"
                label="复制模糊测试命令"
                success="已复制模糊测试命令"
                getText={() => fuzz.recommendedCommand}
              />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
