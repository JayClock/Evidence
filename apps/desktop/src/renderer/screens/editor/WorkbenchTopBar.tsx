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

export const WorkbenchTopBar = ({
  state,
  surfaces,
  pendingCount,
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
  pendingCount: number;
  reviewPending: () => void;
  saveStatus: ReactNode;
  deliveryProgress?: string;
  checking: boolean;
  onRetryCheck?: () => void;
  modelActionsBlocked: boolean;
  openCommands: () => void;
}) => {
  const [saving, setSaving] = useState(false);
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
  const inspectorOpen = layout.inspectorSize !== 'collapsed';
  return (
    <header
      data-workbench-chrome=""
      aria-label="工作台顶栏"
      className="evidence-drag-region grid h-11 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-b border-border bg-surface pr-2 pl-[var(--evidence-traffic-light-space)]"
    >
      <div className="evidence-no-drag flex min-w-0 items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={layout.sidebarOpen ? '收起流程导航' : '展开流程导航'}
          aria-controls="flow-navigator"
          aria-expanded={layout.sidebarOpen}
          onClick={layout.toggleSidebar}
        >
          <PanelLeft aria-hidden="true" />
        </Button>
        <span
          className="min-w-0 truncate text-xs font-semibold"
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
        className="evidence-no-drag"
        onValueChange={(value) => {
          if (value === 'business' || value === 'engineering')
            surfaces.setCanvasLens(value);
        }}
      >
        <ToggleGroupItem value="business">业务视角</ToggleGroupItem>
        <ToggleGroupItem value="engineering">工程视角</ToggleGroupItem>
      </ToggleGroup>
      <div className="evidence-no-drag flex items-center justify-end gap-1">
        {pendingCount > 0 && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="border-warning-border bg-warning-subtle text-warning"
            onClick={reviewPending}
          >
            待拍板 {pendingCount}
          </Button>
        )}
        {onRetryCheck && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={onRetryCheck}
          >
            重试契约校验
          </Button>
        )}
        <Button
          type="button"
          size="xs"
          aria-haspopup="dialog"
          aria-label={deliveryProgress ? `交付 · ${deliveryProgress}` : '交付'}
          aria-expanded={surfaces.deliveryOpen}
          onClick={surfaces.showDelivery}
        >
          交付
          {deliveryProgress && (
            <span className="tabular-nums">· {deliveryProgress}</span>
          )}
          {checking && (
            <span
              role="status"
              className="size-1.5 animate-pulse rounded-full bg-current"
              aria-label="正在校验交付"
            />
          )}
          <ArrowUpRight aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label={inspectorOpen ? '收起上下文面板' : '展开上下文面板'}
          aria-controls="workbench-context"
          aria-expanded={inspectorOpen}
          onClick={layout.toggleInspector}
        >
          <PanelRight aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="xs"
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
