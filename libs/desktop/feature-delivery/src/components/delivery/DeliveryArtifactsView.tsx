import type {
  AcceptanceSyncStatus,
  ContextDeliveryStatus,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import { Button } from '@evidence-poc/desktop-ui-kit';
import { CodePreviewPane } from './CodePreviewPane';
import { IncrementalDiffPanel } from './IncrementalDiffPanel';

const artifactTitles = new Map([
  ['openapi.json', '聚合 OpenAPI 契约'],
  ['topology.json', '服务拓扑'],
  ['routes.json', '路由清单'],
  ['projection.json', '完整模型投影'],
  ['http-journeys.json', 'HTTP 旅程定义'],
  ['limitations.md', '尚未闭环的能力'],
  ['api-changes.md', 'API 变更日志'],
  ['draft-status.json', '草稿状态与诊断'],
]);

export function DraftSyncDetails({
  sync,
}: {
  sync?: ContextDeliveryStatus | null | undefined;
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
    <details className="min-w-0 text-xs">
      <summary className="cursor-pointer">API 草稿自动同步{label}</summary>
      <div className="mt-1 max-h-36 overflow-auto text-workbench-label [overflow-wrap:anywhere]">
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
                  <ul>
                    {issues.map((issue, index) => (
                      <li key={`${index}:${issue}`}>{issue}</li>
                    ))}
                  </ul>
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

export function DeliveryArtifactsView({
  analysis,
  stale,
  path,
  onSelectPath,
  sync,
  acceptance,
  onFocusEntity,
}: {
  analysis: LiveDeliveryPreview | null;
  stale: boolean;
  path: string | null;
  onSelectPath: (path: string | null) => void;
  sync?: ContextDeliveryStatus | null | undefined;
  acceptance?: AcceptanceSyncStatus | null | undefined;
  onFocusEntity?: ((ref: string) => void) | undefined;
}) {
  const artifacts = analysis?.artifacts ?? [];
  const artifact = artifacts.find((item) => item.path === path) ?? artifacts[0];
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,min(34%,440px))_minmax(0,1fr)] gap-4 p-4 xl:gap-6 xl:px-8 xl:py-6">
      <aside
        aria-label="交付导航"
        className="flex min-h-0 min-w-0 flex-col gap-4 overflow-auto overscroll-contain p-0.5"
      >
        <DraftSyncDetails sync={sync} />
        <details className="text-xs">
          <summary className="cursor-pointer">本地验收用例</summary>
          {acceptance?.kind === 'synced' ? (
            <p>{acceptance.flows} 个业务流已生成，未执行 HTTP 验收。</p>
          ) : acceptance?.kind === 'empty' ? (
            <p>没有声明可生成的验收场景。</p>
          ) : acceptance?.kind === 'blocked' ||
            acceptance?.kind === 'failed' ? (
            <p>{acceptance.error}</p>
          ) : (
            <p>等待当前磁盘模型的投影。</p>
          )}
        </details>
        <Button
          aria-pressed={path === null}
          variant={path === null ? 'default' : 'outline'}
          onClick={() => onSelectPath(null)}
        >
          本次增量变更
        </Button>
        <section>
          <h2 className="mb-2 text-sm font-semibold">完整模型投影预览</h2>
          {artifacts.length ? (
            <ul className="flex flex-col gap-2">
              {artifacts.map((item) => (
                <li key={item.path}>
                  <button
                    type="button"
                    aria-pressed={path !== null && item.path === artifact?.path}
                    className="flex w-full min-w-0 flex-col gap-0.5 rounded-lg border border-workbench-border bg-white px-3 py-2 text-left hover:bg-workbench-subtle focus-visible:outline-2 focus-visible:outline-evidence-accent aria-pressed:border-evidence-accent aria-pressed:bg-evidence-active"
                    onClick={() => onSelectPath(item.path)}
                  >
                    <span className="max-w-full truncate text-xs font-semibold">
                      {artifactTitles.get(item.path) ?? item.path}
                    </span>
                    <code
                      className="max-w-full truncate text-[11px] text-workbench-muted"
                      title={item.path}
                    >
                      {item.path}
                    </code>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-workbench-muted">暂无产物预览。</p>
          )}
        </section>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-col overflow-clip rounded-lg border border-workbench-border bg-white">
        <p className="border-b border-workbench-border px-4 py-2 text-[11px] text-workbench-muted">
          会话基线取自打开编辑器时的模型，保存不会重置差异。这里展示完整模型的预览。磁盘上的聚合契约仅包含已同步的上下文。同步不代表授权发布。
        </p>
        {path === null && analysis ? (
          <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
            <IncrementalDiffPanel
              analysis={analysis}
              stale={stale}
              {...(onFocusEntity ? { onFocusEntity } : {})}
            />
          </div>
        ) : artifact ? (
          <CodePreviewPane
            key={`${analysis?.revision}:${artifact.path}`}
            artifact={artifact}
            version={
              artifact.path === 'openapi.json'
                ? analysis?.openapi.openapi
                : undefined
            }
            stale={stale}
          />
        ) : null}
      </div>
    </div>
  );
}
