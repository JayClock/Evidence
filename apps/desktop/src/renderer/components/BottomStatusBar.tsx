import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
  Button,
} from '@evidence-poc/desktop-ui-kit';
import {
  isFulfillmentRequest,
  type ValidationResult,
} from '@evidence-poc/evidence-schema';
import type { DomainGraphLayout } from '@evidence-poc/evidence-canvas-interaction';
import type { SensorReport } from '@evidence-poc/evidence-agent-sensors/browser';
import type {
  AcceptanceSyncStatus,
  ContextDeliveryStatus,
} from '@evidence-poc/desktop-contracts/delivery';

interface BottomStatusBarProps {
  layout: Pick<DomainGraphLayout, 'nodes' | 'contextGroups'>;
  validation: ValidationResult;
  /** Latest sensor verdict; null until the first run finishes. */
  report: SensorReport | null;
  reportStale?: boolean;
  sensorLoading: boolean;
  sensorError: string | null;
  diagnosticsOpen: boolean;
  onToggleDiagnostics: () => void;
  onRerunSensors: () => void;
  deliverySync: ContextDeliveryStatus | null;
  acceptanceSync: AcceptanceSyncStatus | null;
  onOpenDelivery: () => void;
  persistence: import('@evidence-poc/desktop-contracts/projects').PersistenceState;
  reloadError: string | null;
  onReload: () => void;
  onRetryPersistence: () => void;
}

const issueSummary = (validation: ValidationResult): string => {
  if (validation.valid) {
    return 'FM 一致性检查通过';
  }

  const first = validation.issues[0];

  return `${validation.issues.length} 个一致性问题${
    first === undefined ? '' : `：${first.path} ${first.message}`
  }`;
};

const gateLabel = (report: SensorReport): string => {
  if (report.unavailableSensors.length > 0) {
    return '检查器不可用';
  }

  if (!report.passed) {
    return '门禁：不闭合';
  }

  if (
    report.apiSummary &&
    (report.apiSummary.uncoveredEntities.length > 0 ||
      report.apiSummary.breakingChangeCount > 0)
  )
    return '门禁：等待 API 契约审查';
  return report.isStageGateReady ? '门禁：可交下游' : '门禁：等待台账决议';
};

const SensorSummary = ({
  report,
  stale,
  loading,
  error,
  onToggle,
  onRerun,
}: {
  report: SensorReport | null;
  stale: boolean;
  loading: boolean;
  error: string | null;
  onToggle: () => void;
  onRerun: () => void;
}) => {
  if (loading && report === null) {
    return <span>正在运行检查器…</span>;
  }

  if (error !== null) {
    return (
      <span className="flex items-center gap-1.5 text-destructive">
        {error}
        <Button size="xs" variant="outline" type="button" onClick={onRerun}>
          重试
        </Button>
      </span>
    );
  }

  if (report === null) {
    return <span>尚未运行检查器</span>;
  }

  return (
    <span className="flex min-w-0 items-center gap-2">
      <Button
        size="xs"
        variant="outline"
        type="button"
        onClick={onToggle}
        title="展开检查结果"
      >
        <span className="flex items-center gap-1">
          <span
            className={[
              'inline-block h-1.5 w-1.5 rounded-full',
              stale
                ? 'bg-neutral-dot'
                : report.blockCount > 0
                  ? 'bg-destructive'
                  : report.warnCount > 0
                    ? 'bg-warning'
                    : 'bg-success',
            ].join(' ')}
          />
          阻塞 {report.blockCount}
        </span>
        <span className={report.warnCount > 0 ? 'text-warning' : undefined}>
          警告 {report.warnCount}
        </span>
        <span>提示 {report.infoCount}</span>
        <span
          className={
            report.isStageGateReady && !stale ? 'text-success' : 'text-warning'
          }
        >
          {stale ? '检查结果已过期' : gateLabel(report)}
        </span>
      </Button>
      {report.apiSummary === undefined ? null : (
        <span className="text-muted-foreground">
          API {report.apiSummary.totalRoutes} 路由 · 覆盖{' '}
          {(report.apiSummary.coverageRatio * 100).toFixed(0)}%
          {stale ? '（旧结果）' : ''}
        </span>
      )}
      <Button size="xs" variant="outline" type="button" onClick={onRerun}>
        重新检查
      </Button>
    </span>
  );
};

export const BottomStatusBar = ({
  layout,
  validation,
  report,
  reportStale = false,
  sensorLoading,
  sensorError,
  diagnosticsOpen,
  onToggleDiagnostics,
  onRerunSensors,
  deliverySync,
  acceptanceSync,
  onOpenDelivery,
  persistence,
  reloadError,
  onReload,
  onRetryPersistence,
}: BottomStatusBarProps) => (
  <footer className="col-span-2 flex h-8 shrink-0 items-center justify-between gap-3 border-t border-border bg-surface/85 px-3 text-[10px] text-muted-foreground">
    <div className="flex min-w-0 items-center gap-3 overflow-x-auto whitespace-nowrap">
      <span
        title={validation.valid ? undefined : issueSummary(validation)}
        data-diagnostics-open={diagnosticsOpen ? 'true' : 'false'}
      >
        <span
          className={[
            'mr-1 inline-block h-1.5 w-1.5 rounded-full',
            validation.valid ? 'bg-success' : 'bg-destructive',
          ].join(' ')}
        />
        {validation.valid
          ? '静态检查通过'
          : `静态检查 ${validation.issues.length} 项`}
      </span>
      <SensorSummary
        report={report}
        stale={reportStale}
        loading={sensorLoading}
        error={sensorError}
        onToggle={onToggleDiagnostics}
        onRerun={onRerunSensors}
      />
      <Button
        size="xs"
        variant="outline"
        type="button"
        onClick={onOpenDelivery}
        title="查看 API 自动同步详情"
      >
        {deliverySync?.kind === 'synced'
          ? `API 草稿：${deliverySync.synced} 已同步${deliverySync.blocked ? ` · ${deliverySync.blocked} 阻塞` : ''}`
          : deliverySync?.kind === 'failed'
            ? 'API 同步失败'
            : deliverySync?.kind === 'blocked'
              ? 'API 生成受阻'
              : deliverySync?.kind === 'running'
                ? 'API 草稿生成中'
                : 'API 草稿待同步'}
      </Button>
      {acceptanceSync ? (
        <span
          className="shrink-0"
          title={
            acceptanceSync.kind === 'failed' ||
            acceptanceSync.kind === 'blocked'
              ? acceptanceSync.error
              : undefined
          }
        >
          {acceptanceSync.kind === 'synced'
            ? `验收用例：${acceptanceSync.flows} 个流`
            : acceptanceSync.kind === 'empty'
              ? '无验收场景'
              : acceptanceSync.kind === 'failed'
                ? '验收生成失败'
                : acceptanceSync.kind === 'blocked'
                  ? '验收生成受阻'
                  : '验收用例生成中'}
        </span>
      ) : null}
      <span>业务对象 {layout.nodes.length}</span>
      <span>
        权责履约{' '}
        {
          layout.nodes.filter(({ entity }) => isFulfillmentRequest(entity))
            .length
        }
      </span>
      <span>上下文 {layout.contextGroups.length}</span>
    </div>

    <div className="flex shrink-0 items-center gap-1.5">
      <span
        role="status"
        title={
          reloadError ??
          ('error' in persistence ? persistence.error : undefined)
        }
        className={
          reloadError || persistence.kind === 'failed'
            ? 'text-destructive'
            : persistence.kind === 'conflict'
              ? 'text-warning'
              : undefined
        }
      >
        {reloadError ??
          (persistence.kind === 'persisted'
            ? '模型已写入'
            : persistence.kind === 'failed' || persistence.kind === 'conflict'
              ? persistence.error
              : '模型正在同步…')}
      </span>
      {persistence.kind === 'failed' && (
        <Button size="xs" variant="ghost" onClick={onRetryPersistence}>
          重试同步
        </Button>
      )}
      {(persistence.kind === 'conflict' || persistence.kind === 'failed') && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="xs">从磁盘重载</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>放弃编辑并从磁盘重载？</AlertDialogTitle>
              <AlertDialogDescription>
                尚未写入的编辑会丢失，工作台将打开当前磁盘上的模型。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel asChild>
                <Button>取消</Button>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <Button variant="destructive" onClick={onReload}>
                  放弃编辑并重载
                </Button>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  </footer>
);
