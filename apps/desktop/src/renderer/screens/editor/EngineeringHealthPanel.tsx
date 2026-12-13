import { ModelHealthRadar } from '@evidence/desktop-feature-diagnostics';
import { Button } from '@evidence/desktop-ui-kit';
import type { ReactNode } from 'react';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { StoryPlaybackController } from '@evidence/desktop-feature-story';
import type { EditorSurfaces } from './useEditorSurfaces';
import type { EditorModeling } from './useEditorModeling';

export const EngineeringHealthPanel = ({
  state,
  surfaces,
  modeling,
  revealOnGraph,
  story,
  problems,
  problemCount,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  revealOnGraph: (nodeId: string) => void;
  story: StoryPlaybackController;
  problems: ReactNode;
  problemCount?: number;
}) => {
  const { layout, canvasStageRef, openWhatIf } = surfaces;
  const { modelActionsBlocked, dispatchIntent } = modeling;
  return (
    <div className="space-y-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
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
        <Button
          size="xs"
          variant="outline"
          aria-haspopup="dialog"
          onClick={surfaces.openLedger}
        >
          打开总台账
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button
          size="xs"
          variant="outline"
          aria-expanded={layout.isProblemsPanelOpen}
          onClick={layout.toggleProblemsPanel}
        >
          模型合规检查
          {problemCount !== undefined ? ` · ${problemCount} 项需关注` : ''}
        </Button>
        <span
          className={
            state.validation.valid
              ? 'text-muted-foreground'
              : 'text-destructive'
          }
        >
          {state.validation.valid
            ? '基础检查通过'
            : `基础检查发现 ${state.validation.issues.length} 项问题`}
        </span>
      </div>
      {problems}
    </div>
  );
};
