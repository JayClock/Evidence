import { GitBranch, ListTree, Zap, type LucideIcon } from 'lucide-react';

import {
  Button,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  cn,
} from '@evidence-poc/desktop-ui-kit';

import {
  RAIL_TAB_CHORDS,
  type ActivityRailTabId,
} from '../../state/useWorkspaceLayoutState';

/** What a rail button says when it is not just an icon. */
export interface RailBadge {
  /** Count printed inside the pill; omitted for a bare dot. */
  count?: number;
  tone?: 'default' | 'warning' | 'error';
}

export interface ActivityRailProps {
  devMode: boolean;
  pressed: Readonly<Record<ActivityRailTabId, boolean>>;
  onSelect: (tab: ActivityRailTabId) => void;
  badges?: Partial<Record<ActivityRailTabId, RailBadge>>;
}

const items = {
  directory: {
    label: '业务要素目录',
    hint: '浏览并定位画布中的凭证、参与元素与角色',
    icon: ListTree,
  },
  flows: { label: '业务流', hint: '在画布上查看业务流与步骤', icon: GitBranch },
  diagnostics: {
    label: '模型合规检查',
    hint: '检查履约配对、时刻角色与规则一致性',
    icon: Zap,
  },
} satisfies Record<
  ActivityRailTabId,
  { label: string; hint: string; icon: LucideIcon }
>;

const badgeToneClass = (tone: RailBadge['tone']): string =>
  tone === 'error'
    ? 'bg-destructive text-white'
    : tone === 'warning'
      ? 'bg-warning text-white'
      : 'bg-border text-foreground';

export const ActivityRail = ({
  devMode,
  pressed,
  onSelect,
  badges = {},
}: ActivityRailProps) => {
  const renderItem = (id: ActivityRailTabId) => {
    const item = items[id];
    const Icon = item.icon;
    const active = pressed[id];
    const badge = badges[id];
    return (
      <Tooltip key={id}>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            type="button"
            aria-label={item.label}
            aria-pressed={active}
            data-rail-tab={id}
            onClick={() => onSelect(id)}
            className="relative flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none aria-pressed:bg-primary aria-pressed:text-white aria-pressed:hover:bg-primary-hover"
          >
            <Icon aria-hidden="true" className="size-4" />
            {badge === undefined ? null : badge.count === undefined ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-1.5 right-1.5 size-1.5 rounded-full',
                  badgeToneClass(badge.tone),
                )}
              />
            ) : (
              <span
                className={cn(
                  'absolute -top-0.5 -right-0.5 min-w-4 rounded-full px-1 text-[9px] leading-4 font-medium tabular-nums',
                  badgeToneClass(badge.tone),
                )}
              >
                {badge.count}
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right" shortcut={RAIL_TAB_CHORDS[id]}>
          {item.hint}
        </TooltipContent>
      </Tooltip>
    );
  };
  return (
    <nav
      aria-label="活动导轨"
      data-region="activity-rail"
      data-workbench-chrome=""
      className="flex h-full w-12 shrink-0 flex-col items-center gap-1.5 border-r border-border bg-surface py-2"
    >
      <TooltipProvider>
        <div
          role="group"
          aria-label="左侧抽屉"
          className="flex flex-col items-center gap-1.5"
        >
          {renderItem('directory')}
          {renderItem('flows')}
        </div>
        {devMode && (
          <div
            role="group"
            aria-label="底部面板"
            className="mt-auto flex flex-col items-center gap-1.5"
          >
            <Separator />
            {renderItem('diagnostics')}
          </div>
        )}
      </TooltipProvider>
    </nav>
  );
};
