import { History, Square, SquareCheck } from 'lucide-react';
import { Button, Kbd } from '@evidence/desktop-ui-kit';
import type { AppPreferences } from '@evidence/desktop-contracts/settings';
import { version } from '../../../../package.json';

export function DashboardFooter({
  preferences,
  disabled,
  shortcut,
  hasRecents,
  onChange,
}: {
  preferences?: AppPreferences;
  disabled: boolean;
  shortcut: string;
  hasRecents: boolean;
  onChange: (patch: Partial<AppPreferences>) => void;
}) {
  const CloseIcon = preferences?.closeDashboardOnOpen ? SquareCheck : Square;
  return (
    <footer className="flex min-h-dashboard-footer-height shrink-0 flex-wrap items-center gap-x-3 border-t border-border bg-surface px-4 text-[11px] text-muted-foreground">
      <span className="mr-auto">v{version} · 履约建模法</span>
      <div
        className="flex flex-wrap items-center gap-3"
        aria-label="快捷键提示"
      >
        <span>
          <Kbd>{shortcut}O</Kbd> 打开
        </span>
        <span>
          <Kbd>{shortcut}I</Kbd> AI 起草
        </span>
        {hasRecents && (
          <span>
            <Kbd>{shortcut}F</Kbd> 过滤
          </span>
        )}
        <span>
          <Kbd>{shortcut},</Kbd> 设置
        </span>
      </div>
      {preferences && (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={disabled}
            aria-pressed={preferences.closeDashboardOnOpen}
            onClick={() =>
              onChange({
                closeDashboardOnOpen: !preferences.closeDashboardOnOpen,
              })
            }
          >
            <CloseIcon
              aria-hidden="true"
              className="size-3.5 text-primary"
              data-icon="inline-start"
            />
            打开工作台后关闭首页
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={disabled}
            aria-pressed={preferences.reopenLastProject}
            aria-label="启动时恢复上次项目"
            onClick={() =>
              onChange({ reopenLastProject: !preferences.reopenLastProject })
            }
          >
            <History
              aria-hidden="true"
              className="size-3.5"
              data-icon="inline-start"
            />
            启动恢复：{preferences.reopenLastProject ? '开' : '关'}
          </Button>
        </div>
      )}
    </footer>
  );
}
