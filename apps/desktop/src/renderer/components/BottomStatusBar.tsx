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
  devMode: boolean;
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

const gateLabel = (report: SensorReport): string => {
  if (report.unavailableSensors.length > 0) {
    return '检查暂不可用';
  }

  if (!report.passed) {
    return '待完善';
  }

  if (
    report.apiSummary &&
    (report.apiSummary.uncoveredEntities.length > 0 ||
      report.apiSummary.breakingChangeCount > 0)
  )
    return '待审核接口';
  return report.isStageGateReady ? '可交付' : '待确认要素';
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
    return <span>正在检查…</span>;
  }

  if (error !== null) {
    return (
      <span className="flex items-center gap-1.5 text-destructive">
        检查暂不可用
        <Button size="xs" variant="outline" type="button" onClick={onRerun}>
          重试
        </Button>
      </span>
    );
  }

  if (report === null) {
    return <span>尚未检查</span>;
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
          需处理 {report.blockCount}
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
      <Button size="xs" variant="outline" type="button" onClick={onRerun}>
        重新检查
      </Button>
    </span>
  );
};

export const BottomStatusBar = ({
  devMode,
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
      {devMode && (
        <>
          <span
            title={
              validation.valid
                ? '模型合规检查通过'
                : '请在模型合规检查中查看问题'
            }
            data-diagnostics-open={diagnosticsOpen ? 'true' : 'false'}
          >
            <span
              className={[
                'mr-1 inline-block h-1.5 w-1.5 rounded-full',
                validation.valid ? 'bg-success' : 'bg-destructive',
              ].join(' ')}
            />
            {validation.valid
              ? '基础检查通过'
              : `基础检查发现 ${validation.issues.length} 项问题`}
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
            title="查看接口交付详情"
          >
            {deliverySync?.kind === 'synced'
              ? `接口草稿：${deliverySync.synced} 已更新${deliverySync.blocked ? ` · ${deliverySync.blocked} 待完善` : ''}`
              : deliverySync?.kind === 'failed'
                ? '接口草稿更新失败'
                : deliverySync?.kind === 'blocked'
                  ? '接口草稿待完善'
                  : deliverySync?.kind === 'running'
                    ? '正在生成接口草稿…'
                    : '接口草稿待更新'}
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
                ? `验收场景：${acceptanceSync.flows} 个`
                : acceptanceSync.kind === 'empty'
                  ? '无验收场景'
                  : acceptanceSync.kind === 'failed'
                    ? '验收场景生成失败'
                    : acceptanceSync.kind === 'blocked'
                      ? '验收场景待完善'
                      : '验收场景生成中'}
            </span>
          ) : null}
        </>
      )}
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
        {reloadError
          ? '重新加载失败'
          : persistence.kind === 'persisted'
            ? '已保存'
            : persistence.kind === 'failed'
              ? '保存失败'
              : persistence.kind === 'conflict'
                ? '文件已在外部更新'
                : '正在保存…'}
      </span>
      {persistence.kind === 'failed' && (
        <Button size="xs" variant="ghost" onClick={onRetryPersistence}>
          重试保存
        </Button>
      )}
      {(persistence.kind === 'conflict' || persistence.kind === 'failed') && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="xs">重新加载</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>放弃未保存的修改并重新加载？</AlertDialogTitle>
              <AlertDialogDescription>
                未保存的修改会丢失，工作台将打开文件中的最新版本。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel asChild>
                <Button>取消</Button>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <Button variant="destructive" onClick={onReload}>
                  放弃修改并重新加载
                </Button>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  </footer>
);
