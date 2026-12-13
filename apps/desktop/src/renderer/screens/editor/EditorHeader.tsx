import { ModelHealthRadar } from '@evidence/desktop-feature-diagnostics';
import {
  downloadLedgerCsv,
  useEntityLedger,
} from '@evidence/desktop-feature-ledger';
import { IncrementalHardeningBadge } from '@evidence/desktop-feature-agent';
import { TopHeader } from '../../components/TopHeader';
import {
  Button,
  KbdChord,
  ToggleGroup,
  ToggleGroupItem,
  toast,
} from '@evidence/desktop-ui-kit';
import { useState } from 'react';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';
import type { CanvasNavigation } from './useCanvasNavigation';
import type { StoryPlaybackController } from '@evidence/desktop-feature-story';

export const EditorHeader = ({
  state,
  surfaces,
  modeling,
  story,
  openCommands,
  onReviewAssumptions,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  story: StoryPlaybackController;
  openCommands: () => void;
  onReviewAssumptions: (flowId: string) => void;
}) => {
  const { modelActionsBlocked } = modeling;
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
  const pending =
    state.document.assumptions?.filter(
      ({ status, impact }) => status === 'ai_assumed' && impact === 'high',
    ) ?? [];
  const first = pending[0]?.targetRefs[0]?.storyId;
  const selectedPending = story.projection?.assumptions?.some(
    ({ status, impact }) => status === 'ai_assumed' && impact === 'high',
  );
  const reviewFlow = selectedPending ? story.projection?.flowId : first;
  const progress = story.projection?.prefixProgress;
  return (
    <TopHeader
      projectName={state.project.name}
      mode={surfaces.workbenchMode}
      onModeChange={surfaces.setWorkbenchMode}
      onOpenCommandPalette={openCommands}
      storyFrontier={
        progress?.totalCount || pending.length || modeling.hardening.active ? (
          <div
            className="flex items-center gap-1.5 rounded-full bg-muted px-2 text-xs"
            aria-label="业务审阅与契约前沿"
          >
            {progress?.totalCount ? (
              <span className="whitespace-nowrap text-muted-foreground">
                {progress.compiledCount}/{progress.totalCount} 步已就绪
              </span>
            ) : null}
            {pending.length && reviewFlow ? (
              <Button
                size="xs"
                variant="outline"
                onClick={() => onReviewAssumptions(reviewFlow)}
              >
                待拍板 {pending.length} 项
              </Button>
            ) : null}
            {modeling.hardening.active ? (
              <IncrementalHardeningBadge status="working" />
            ) : progress?.frontierCategory === 'hardening' ? (
              <Button
                size="xs"
                variant="ghost"
                onClick={modeling.hardening.retry}
              >
                重试契约校验
              </Button>
            ) : null}
          </div>
        ) : undefined
      }
      draftAction={
        state.project.draft && (
          <Button
            type="button"
            variant="default"
            loading={saving}
            disabled={modelActionsBlocked || !state.persistenceId}
            onClick={() => void saveDraft()}
          >
            保存到本地项目…
          </Button>
        )
      }
    />
  );
};

export const EngineeringToolbar = ({
  state,
  surfaces,
  modeling,
  navigation,
  story,
  entityLedger,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  navigation: CanvasNavigation;
  story: StoryPlaybackController;
  entityLedger: ReturnType<typeof useEntityLedger>;
}) => {
  const { ledgerActive, canvasStageRef, openWhatIf } = surfaces;
  const { modelActionsBlocked, dispatchIntent } = modeling;
  const { revealOnGraph } = navigation;
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-3 py-1">
      <ToggleGroup
        type="single"
        aria-label="工程视图"
        value={surfaces.engineeringSubView}
        onValueChange={(view) => {
          if (view === 'graph' || view === 'ledger')
            surfaces.setEngineeringSubView(view);
        }}
      >
        <ToggleGroupItem value="graph">画布</ToggleGroupItem>
        <ToggleGroupItem value="ledger" aria-label="总台账">
          总台账 <KbdChord chord="⌘+1" />
        </ToggleGroupItem>
      </ToggleGroup>
      {ledgerActive && (
        <Button
          size="xs"
          variant="outline"
          disabled={!entityLedger.rows.length}
          onClick={() => {
            try {
              downloadLedgerCsv(state.project.name, entityLedger.rows);
            } catch {
              toast.error('无法导出总台账 CSV');
            }
          }}
        >
          导出 CSV
        </Button>
      )}
      <div className="ml-auto">
        <ModelHealthRadar
          graph={state.graph}
          canLocate={(nodeId) => state.layout.nodeById.has(nodeId)}
          inquiryBusy={modelActionsBlocked}
          onAction={(kind, issue) => {
            const target =
              kind === 'locate' ? issue.targetNodeId : issue.inquiry?.nodeId;
            if (!target || !state.layout.nodeById.has(target)) return false;
            if (kind === 'guide' && (modelActionsBlocked || !issue.inquiry))
              return false;
            canvasStageRef.current?.focus();
            revealOnGraph(target);
            if (kind === 'guide' && issue.inquiry?.kind === 'story') {
              if (story.openAtEntityExample(target)) openWhatIf();
              else return false;
            } else if (kind === 'guide')
              void dispatchIntent({
                focus: { kind: 'entities', nodeIds: [target] },
                prompt: `请用 scan_model_health 复核体检发现项 ${issue.id}。若它仍存在，针对这项发现问我一个澄清问题；若已消失则停止。本轮不修改模型。`,
                readOnly: true,
              });
            return true;
          }}
        />
      </div>
    </div>
  );
};
