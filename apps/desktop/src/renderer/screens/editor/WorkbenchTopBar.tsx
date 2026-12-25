import { useState, type ReactNode } from 'react';
import {
  BookOpen,
  CircleHelp,
  CodeXml,
  Ellipsis,
  Presentation,
  PanelLeft,
  PanelRight,
  Package,
  Search,
} from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Separator,
  cn,
  ToggleGroup,
  ToggleGroupItem,
  toast,
  ariaShortcuts,
  commandKeys,
  shortcutLabel,
} from '@evidence/desktop-ui-kit';
import type { CommandItem } from '../../state/commandRegistry';
import type { EditorSessionState } from '../../state/useEditorSession';
import { SettingsButton } from '../../components/settings/SettingsButton';
import type { EditorSurfaces } from './useEditorSurfaces';

const lensTabClass =
  'h-8 gap-1.5 rounded-md px-2 text-[13px] @min-[390px]/workspace:px-4 data-[state=on]:font-semibold data-[state=on]:text-primary';

export const WorkbenchTopBar = ({
  state,
  surfaces,
  healthBlocks,
  deliveryReady,
  saveStatus,
  deliveryProgress,
  pendingAssumptionCount,
  onNextAssumption,
  checking,
  modelActionsBlocked,
  commands,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  healthBlocks: number;
  deliveryReady: boolean;
  saveStatus: ReactNode;
  deliveryProgress?: string;
  pendingAssumptionCount: number;
  onNextAssumption?: () => void;
  checking: boolean;
  modelActionsBlocked: boolean;
  commands: readonly CommandItem[];
}) => {
  const palette = commands.find(({ id }) => id === 'view.palette');
  const help = commands.find(({ id }) => id === 'view.shortcuts');
  const recheck = commands.find(({ id }) => id === 'diagnostics.rerun');
  const delivery = commands.find(({ id }) => id === 'delivery.contract');
  const [saving, setSaving] = useState(false);
  const saveDraft = async () => {
    if (!state.persistenceId || saving || state.session.isDocumentLocked())
      return;
    const unlock = await state.pauseEdits();
    setSaving(true);
    try {
      const result = await window.evidenceAPI.projects.saveDraft({
        rootPath: state.rootPath,
        persistenceId: state.persistenceId,
      });
      if (!result.success && !result.canceled) toast.error(result.error);
      if (result.success && result.openError)
        toast.error(`已保存到 ${result.rootPath}。${result.openError}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '无法保存草稿。');
    } finally {
      unlock();
      setSaving(false);
    }
  };
  const { layout } = surfaces;
  const { companionGraphOpen } = layout;
  const isMac = window.evidenceAPI.system.platform === 'darwin';
  return (
    <header
      data-workbench-chrome=""
      aria-label="工作台顶栏"
      onDoubleClick={(event) => {
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest('button, a, input, textarea, select, [role="button"]')
        )
          return;
        void window.evidenceAPI.system.toggleWindowMaximize();
      }}
      className="evidence-drag-region grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 border-b border-border bg-surface px-2 @min-[760px]/workspace:h-topbar-height @min-[760px]/workspace:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @min-[760px]/workspace:px-[18px]"
    >
      <div
        className={cn(
          'col-span-2 flex min-w-0 items-center gap-1 @max-[480px]/workspace:col-start-1 @max-[480px]/workspace:row-start-1 @max-[480px]/workspace:pr-18 @max-[760px]/workspace:min-h-topbar-height @min-[760px]/workspace:col-span-1',
          isMac &&
            'pl-[calc(var(--evidence-traffic-light-space)-8px)] @min-[760px]/workspace:pl-[calc(var(--evidence-traffic-light-space)-18px)]',
        )}
      >
        <span className="flex shrink-0 items-center gap-2 text-[17px] font-bold tracking-tight">
          <svg
            aria-hidden="true"
            viewBox="0 0 28 28"
            fill="currentColor"
            className="size-7 text-primary"
          >
            <path d="M2 7 14 1l12 6-12 6zM2 11l12 6 12-6v5l-12 6L2 16zM2 20l12 6 12-6v2L14 28 2 22z" />
          </svg>
          <span className="hidden @min-[390px]/workspace:inline">Evidence</span>
        </span>
        <Separator
          orientation="vertical"
          className="mx-3 hidden data-[orientation=vertical]:h-5 @min-[920px]/workspace:block"
        />
        <span
          className="min-w-0 truncate text-[13px] font-semibold"
          title={state.project.name}
        >
          {state.project.name}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={layout.sidebarOpen ? '收起流程导航' : '展开流程导航'}
          aria-controls="flow-navigator"
          aria-expanded={layout.sidebarOpen}
          data-workbench-trigger="navigator"
          onClick={layout.toggleSidebar}
        >
          <PanelLeft size={14} aria-hidden="true" />
        </Button>
        {saveStatus}
        {state.project.draft && (
          <Button
            type="button"
            size="xs"
            loading={saving}
            disabled={modelActionsBlocked || !state.persistenceId}
            className="hidden @min-[1180px]/workspace:inline-flex"
            onClick={() => void saveDraft()}
          >
            保存到本地项目…
          </Button>
        )}
      </div>
      <ToggleGroup
        type="single"
        segmented
        aria-label="工作台视角"
        aria-keyshortcuts={ariaShortcuts(commandKeys.canvasLens)}
        value={surfaces.canvasLens}
        className="evidence-no-drag rounded-lg"
        title={`切换工作台视角（${shortcutLabel(commandKeys.canvasLens[0])}）`}
        onValueChange={(value) => {
          if (value === 'business' || value === 'engineering')
            surfaces.setCanvasLens(value);
        }}
      >
        <ToggleGroupItem
          value="business"
          aria-label="业务视角"
          className={lensTabClass}
        >
          <BookOpen size={14} aria-hidden="true" />
          <span>
            业务<span className="@max-[390px]/workspace:hidden">视角</span>
          </span>
        </ToggleGroupItem>
        <ToggleGroupItem
          value="engineering"
          aria-label="工程视角"
          className={cn(lensTabClass, 'data-[state=on]:text-dev-accent')}
        >
          <CodeXml size={14} aria-hidden="true" />
          <span>
            工程<span className="@max-[390px]/workspace:hidden">视角</span>
          </span>
        </ToggleGroupItem>
      </ToggleGroup>
      <div className="flex min-w-0 items-center justify-end gap-0.5 @max-[480px]/workspace:contents @min-[920px]/workspace:gap-1.5">
        {(surfaces.selectedFlowId || layout.focusedReading) && (
          <Button
            type="button"
            variant={layout.focusedReading ? 'secondary' : 'ghost'}
            size="sm"
            aria-label="专注演练"
            aria-pressed={layout.focusedReading}
            title={
              layout.focusedReading ? '恢复完整导航' : '只显示当前流程和分幕'
            }
            className="evidence-no-drag shrink-0 gap-1.5 px-2 aria-pressed:bg-accent aria-pressed:text-primary"
            onClick={layout.toggleFocusedReading}
          >
            <Presentation aria-hidden="true" />
            <span className="hidden @min-[1280px]/workspace:inline">
              {layout.focusedReading ? '退出专注' : '专注演练'}
            </span>
          </Button>
        )}
        {pendingAssumptionCount > 0 && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onNextAssumption}
            title="定位下一条待确认假设"
            className="hidden shrink-0 tabular-nums @min-[920px]/workspace:inline-flex"
          >
            待确认 {pendingAssumptionCount}
          </Button>
        )}
        <div className="contents @max-[480px]/workspace:col-span-2 @max-[480px]/workspace:col-start-1 @max-[480px]/workspace:row-start-1 @max-[480px]/workspace:flex @max-[480px]/workspace:justify-self-end">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={palette?.perform}
            aria-label="打开快速命令"
            aria-keyshortcuts={palette?.keys && ariaShortcuts(palette.keys)}
            data-workbench-trigger="commands"
            title="搜索命令与业务对象"
          >
            <Search size={14} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-haspopup="dialog"
            aria-label="工作台快捷键"
            title="工作台快捷键"
            onClick={help?.perform}
          >
            <CircleHelp size={14} aria-hidden="true" />
          </Button>
        </div>
        <div className="contents @max-[480px]/workspace:flex @max-[480px]/workspace:items-center @max-[480px]/workspace:justify-end @max-[480px]/workspace:gap-0.5">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={companionGraphOpen ? '收起伴随图' : '展开伴随图'}
            aria-controls="workbench-canvas"
            aria-expanded={companionGraphOpen}
            data-workbench-trigger="companion"
            className="size-control-md aria-expanded:bg-accent aria-expanded:text-primary"
            onClick={layout.toggleCompanionGraph}
          >
            <PanelRight size={14} aria-hidden="true" />
          </Button>
          <SettingsButton />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="更多工作台操作"
                className={
                  state.project.draft
                    ? '@min-[1180px]/workspace:hidden'
                    : '@min-[920px]/workspace:hidden'
                }
              >
                <Ellipsis size={14} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {state.project.draft && (
                <DropdownMenuItem
                  disabled={
                    modelActionsBlocked || !state.persistenceId || saving
                  }
                  onSelect={() => void saveDraft()}
                >
                  保存到本地项目…
                </DropdownMenuItem>
              )}
              {pendingAssumptionCount > 0 && (
                <DropdownMenuItem
                  disabled={!onNextAssumption}
                  onSelect={onNextAssumption}
                >
                  待确认 {pendingAssumptionCount}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                disabled={!recheck || recheck.disabled}
                onSelect={() => void recheck?.perform()}
              >
                {recheck?.title}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Separator
            orientation="vertical"
            className="mx-1 hidden data-[orientation=vertical]:h-5 @min-[920px]/workspace:block"
          />
          <Button
            type="button"
            size="md"
            variant="delivery"
            aria-haspopup="dialog"
            aria-label={
              healthBlocks
                ? `交付 · ${healthBlocks} 项阻断`
                : deliveryReady && !checking
                  ? '交付就绪'
                  : '交付'
            }
            title={
              deliveryProgress
                ? `当前流程示例就绪 ${deliveryProgress} 步`
                : '打开交付中心'
            }
            aria-expanded={surfaces.deliveryOpen}
            data-workbench-trigger="delivery"
            aria-keyshortcuts={delivery?.keys && ariaShortcuts(delivery.keys)}
            onClick={delivery?.perform}
          >
            <Package size={14} aria-hidden="true" data-icon="inline-start" />
            <span className="hidden @min-[480px]/workspace:inline">交付</span>
            {healthBlocks > 0 && (
              <span aria-hidden="true" className="tabular-nums">
                {healthBlocks}
              </span>
            )}
            <span
              aria-hidden="true"
              className={cn(
                'size-1.5 rounded-full',
                healthBlocks
                  ? 'bg-destructive'
                  : deliveryReady && !checking
                    ? 'bg-success'
                    : 'bg-warning',
              )}
            />
          </Button>
        </div>
      </div>
    </header>
  );
};
