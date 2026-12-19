import { useState, type ReactNode } from 'react';
import { ArrowUpRight, PanelLeft, PanelRight, Search } from 'lucide-react';
import {
  Button,
  KbdChord,
  ToggleGroup,
  ToggleGroupItem,
  toast,
} from '@evidence/desktop-ui-kit';
import { CHORDS } from '../../state/commandRegistry';
import type { EditorSessionState } from '../../state/useEditorSession';
import { SettingsButton } from '../../components/settings/SettingsButton';
import type { EditorSurfaces } from './useEditorSurfaces';

const lensTabClass =
  'rounded-md px-3 data-[state=on]:font-semibold data-[state=on]:text-foreground';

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
      className="evidence-drag-region grid h-topbar-height shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-border bg-surface pr-3.5 pl-[var(--evidence-traffic-light-space)]"
    >
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={layout.sidebarOpen ? '收起流程导航' : '展开流程导航'}
          aria-controls="flow-navigator"
          aria-expanded={layout.sidebarOpen}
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
        <ToggleGroupItem value="business" className={lensTabClass}>
          业务视角
        </ToggleGroupItem>
        <ToggleGroupItem value="engineering" className={lensTabClass}>
          工程视角
          <span className="hidden xl:inline" aria-hidden="true">
            <KbdChord chord={CHORDS.canvasLens} />
          </span>
        </ToggleGroupItem>
      </ToggleGroup>
      <div className="flex items-center justify-end gap-1.5">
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
          onClick={surfaces.showDelivery}
        >
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${healthBlocks ? 'bg-destructive' : deliveryReady && !checking ? 'bg-success' : 'bg-warning'}`}
          />
          {healthBlocks
            ? `交付 · ${healthBlocks} 项阻断`
            : deliveryProgress
              ? '交付就绪'
              : '交付'}
          {!healthBlocks && deliveryProgress && (
            <span className="rounded bg-primary-foreground/15 px-1 tabular-nums">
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
            className="shrink-0 tabular-nums"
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
          title="搜索命令与业务对象"
        >
          <Search aria-hidden="true" className="size-3.5" />
          <span className="hidden xl:inline">
            <KbdChord chord={CHORDS.palette} />
          </span>
        </Button>
        <SettingsButton />
      </div>
    </header>
  );
};
