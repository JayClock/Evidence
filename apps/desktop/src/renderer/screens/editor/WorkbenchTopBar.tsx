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
  pendingAssumptionCount,
  healthBlocks,
  healthSuggestions,
  unresolvedDisputeCount,
  reviewPending,
  saveStatus,
  deliveryProgress,
  checking,
  onRetryCheck,
  modelActionsBlocked,
  openCommands,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  pendingAssumptionCount: number;
  healthBlocks: number;
  healthSuggestions: number;
  unresolvedDisputeCount: number;
  reviewPending: () => void;
  saveStatus: ReactNode;
  deliveryProgress?: string;
  checking: boolean;
  onRetryCheck?: () => void;
  modelActionsBlocked: boolean;
  openCommands: () => void;
}) => {
  const [saving, setSaving] = useState(false);
  const pendingCount = pendingAssumptionCount + unresolvedDisputeCount;
  const saveDraft = async () => {
    if (!state.persistenceId || saving || state.session.isDocumentLocked())
      return;
    const unlock = state.session.lockDocument();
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
      className="evidence-drag-region grid h-11 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-border bg-surface pr-3.5 pl-[var(--evidence-traffic-light-space)]"
    >
      <div className="evidence-no-drag flex min-w-0 items-center gap-2">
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
          className="min-w-0 truncate text-[13px] font-semibold"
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
        aria-label="工作台视角"
        aria-keyshortcuts="Shift+D"
        value={surfaces.canvasLens}
        className="evidence-no-drag rounded-lg px-[3px]"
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
      <div className="evidence-no-drag flex items-center justify-end gap-1.5">
        {pendingCount > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-full border-warning-border bg-warning-subtle px-2.5 text-warning hover:border-warning hover:bg-warning-subtle"
            title={`${pendingAssumptionCount} 条口径待拍板 · ${unresolvedDisputeCount} 条争议待核对`}
            onClick={reviewPending}
          >
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-warning"
            />
            待确认 <span className="tabular-nums">{pendingCount}</span>
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-haspopup="dialog"
          aria-expanded={surfaces.healthDrawerOpen}
          aria-label={`模型检查${healthBlocks ? `，${healthBlocks} 项阻断交付` : healthSuggestions ? `，${healthSuggestions} 项建议` : ''}`}
          className={`rounded-full px-2.5 ${healthBlocks ? 'border-destructive/40 bg-destructive-subtle text-destructive' : healthSuggestions ? 'border-warning-border bg-warning-subtle text-warning' : ''}`}
          onClick={surfaces.openHealth}
        >
          {(healthBlocks > 0 || healthSuggestions > 0) && (
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-current"
            />
          )}
          检查
          {healthBlocks || healthSuggestions
            ? ` ${healthBlocks || healthSuggestions}`
            : ''}
        </Button>
        {onRetryCheck && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={onRetryCheck}
          >
            重新检查交付就绪度
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          className="border-foreground bg-foreground px-2.5 text-primary-foreground hover:border-foreground hover:bg-secondary-foreground"
          aria-haspopup="dialog"
          aria-label={
            deliveryProgress ? `交付就绪 ${deliveryProgress} 步` : '交付'
          }
          title={
            deliveryProgress ? '当前流程已就绪的步骤数 / 总步骤数' : undefined
          }
          aria-expanded={surfaces.deliveryOpen}
          onClick={surfaces.showDelivery}
        >
          {deliveryProgress ? '交付就绪' : '交付'}
          {deliveryProgress && (
            <span className="rounded bg-primary-foreground/15 px-1 tabular-nums">
              {deliveryProgress} 步
            </span>
          )}
          {checking && (
            <span
              role="status"
              className="size-1.5 animate-pulse rounded-full bg-current"
              aria-label="正在校验交付"
            />
          )}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Button>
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
