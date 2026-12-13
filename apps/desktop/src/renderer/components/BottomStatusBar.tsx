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
import { McpStatusPill } from './McpStatusPill';

interface BottomStatusBarProps {
  hardeningActive: boolean;
  persistence: import('@evidence/desktop-contracts/projects').PersistenceState;
  reloadError: string | null;
  onReload: () => void;
  onRetryPersistence: () => void;
}

export const BottomStatusBar = ({
  hardeningActive,
  persistence,
  reloadError,
  onReload,
  onRetryPersistence,
}: BottomStatusBarProps) => (
  <footer className="flex h-7 shrink-0 items-center gap-3 border-t border-border bg-surface px-3 text-xs text-muted-foreground">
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
    <span aria-live="polite" className="min-w-0 truncate">
      {hardeningActive ? '后台契约校验中…' : '后台契约校验待命'}
    </span>
    <div className="ml-auto shrink-0">
      <McpStatusPill />
    </div>
  </footer>
);
