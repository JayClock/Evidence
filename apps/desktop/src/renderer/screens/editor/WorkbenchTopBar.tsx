import { useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  Ellipsis,
  PanelLeft,
  PanelRight,
  Search,
} from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  KbdChord,
  ToggleGroup,
  ToggleGroupItem,
  toast,
} from '@evidence/desktop-ui-kit';
import { CHORDS, type CommandItem } from '../../state/commandRegistry';
import type { EditorSessionState } from '../../state/useEditorSession';
import { SettingsButton } from '../../components/settings/SettingsButton';
import type { EditorSurfaces } from './useEditorSurfaces';

const lensTabClass =
  'rounded-md px-2 @min-[390px]/workspace:px-3 data-[state=on]:font-semibold data-[state=on]:text-foreground';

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
  openCommands,
  recheckCommand,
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
  openCommands: () => void;
  recheckCommand: CommandItem;
}) => {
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
      className="evidence-drag-region grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 border-b border-border bg-surface px-1 @min-[760px]/workspace:h-topbar-height @min-[760px]/workspace:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @min-[760px]/workspace:pr-3.5 @min-[760px]/workspace:pl-[var(--evidence-traffic-light-space)]"
    >
      <div className="col-span-2 flex min-w-0 items-center gap-1 @max-[760px]/workspace:min-h-topbar-height @max-[760px]/workspace:pl-[var(--evidence-traffic-light-space)] @min-[760px]/workspace:col-span-1 @min-[920px]/workspace:gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={layout.sidebarOpen ? '收起流程导航' : '展开流程导航'}
          aria-controls="flow-navigator"
          aria-expanded={layout.sidebarOpen}
          data-workbench-trigger="navigator"
          className="aria-expanded:bg-accent aria-expanded:text-primary"
          onClick={layout.toggleSidebar}
        >
          <PanelLeft aria-hidden="true" className="size-4" />
        </Button>
        <span
          className="min-w-0 truncate text-[13px] font-semibold select-none"
          title={state.project.name}
        >
          {state.project.name}
        </span>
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
        aria-keyshortcuts="Shift+D"
        value={surfaces.canvasLens}
        className="evidence-no-drag rounded-lg"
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
          <span>
            业务<span className="@max-[390px]/workspace:hidden">视角</span>
          </span>
        </ToggleGroupItem>
        <ToggleGroupItem
          value="engineering"
          aria-label="工程视角"
          className={lensTabClass}
        >
          <span>
            工程<span className="@max-[390px]/workspace:hidden">视角</span>
          </span>
          <span
            className="hidden @min-[1280px]/workspace:inline"
            aria-hidden="true"
          >
            <KbdChord chord={CHORDS.canvasLens} />
          </span>
        </ToggleGroupItem>
      </ToggleGroup>
      <div className="flex min-w-0 items-center justify-end gap-0.5 @min-[920px]/workspace:gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="delivery"
          aria-haspopup="dialog"
          aria-label={
            healthBlocks
              ? `交付 · ${healthBlocks} 项阻断`
              : deliveryProgress
                ? `交付就绪 ${deliveryProgress} 步`
                : '交付'
          }
          title={
            deliveryProgress ? '当前流程已就绪的步骤数 / 总步骤数' : undefined
          }
          aria-expanded={surfaces.deliveryOpen}
          data-workbench-trigger="delivery"
          onClick={surfaces.showDelivery}
        >
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${healthBlocks ? 'bg-destructive' : deliveryReady && !checking ? 'bg-success' : 'bg-warning'}`}
          />
          <span className="hidden @min-[920px]/workspace:inline">
            {healthBlocks
              ? `交付 · ${healthBlocks} 项阻断`
              : deliveryProgress
                ? '交付就绪'
                : '交付'}
          </span>
          {healthBlocks > 0 && (
            <span
              aria-hidden="true"
              className="tabular-nums @min-[920px]/workspace:hidden"
            >
              {healthBlocks}
            </span>
          )}
          {!healthBlocks && deliveryProgress && (
            <span className="hidden rounded bg-primary-foreground/15 px-1 tabular-nums @min-[920px]/workspace:inline">
              {deliveryProgress} 步
            </span>
          )}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Button>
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
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={companionGraphOpen ? '收起伴随图' : '展开伴随图'}
          aria-controls="workbench-canvas"
          aria-expanded={companionGraphOpen}
          data-workbench-trigger="companion"
          onClick={layout.toggleCompanionGraph}
        >
          <PanelRight aria-hidden="true" className="size-4" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={openCommands}
          aria-label="打开快速命令"
          data-workbench-trigger="commands"
          title="搜索命令与业务对象"
        >
          <Search aria-hidden="true" className="size-3.5" />
          <span className="hidden @min-[1280px]/workspace:inline">
            <KbdChord chord={CHORDS.palette} />
          </span>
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
              <Ellipsis aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {state.project.draft && (
              <DropdownMenuItem
                disabled={modelActionsBlocked || !state.persistenceId || saving}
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
              disabled={recheckCommand.disabled}
              onSelect={() => void recheckCommand.perform()}
            >
              {recheckCommand.title}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
