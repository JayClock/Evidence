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
} from '@evidence/desktop-ui-kit';

interface WorkbenchSaveStatusProps {
  persistence: import('@evidence/desktop-contracts/projects').PersistenceState;
  reloadError: string | null;
  onReload: () => void;
  onRetryPersistence: () => void;
}

export const WorkbenchSaveStatus = ({
  persistence,
  reloadError,
  onReload,
  onRetryPersistence,
}: WorkbenchSaveStatusProps) =>
  persistence.kind === 'persisted' && !reloadError ? null : (
    <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-lg bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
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
  );
