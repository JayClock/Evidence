import { Button } from '@evidence/desktop-ui-kit';
import {
  rehearsalRangeOf,
  type FlowPrefixProgress,
} from '@evidence/model-core';
import type { RehearsalScope } from '@evidence/desktop-contracts/agentIpc';
import type { ResolvedEngineeringRoute } from './resolveChainRoute';

export interface ChainGuidance {
  progress?: FlowPrefixProgress;
  atOrBeyondFrontier: boolean;
  frontierGaps?: readonly string[];
  previousReadyStep?: number;
  onJumpToStep: (sequence: number, exitLens?: boolean) => void;
  onRehearsalPrefix?: (scope: RehearsalScope) => void;
  onGenerateScenario?: () => void;
}

export function ChainReadinessNotice({
  kind,
  flowId,
  hasStories,
  guidance,
}: {
  kind: ResolvedEngineeringRoute['readinessKind'];
  flowId?: string;
  hasStories: boolean;
  guidance: ChainGuidance;
}) {
  const {
    progress,
    atOrBeyondFrontier,
    previousReadyStep,
    onJumpToStep,
    onGenerateScenario,
    onRehearsalPrefix,
    frontierGaps,
  } = guidance;
  const frontier = progress?.frontierStepSequence;
  const rehearsal = rehearsalRangeOf(progress);
  let content;
  if (kind === 'structural_only') {
    content = (
      <>
        <p>当前处于结构走查阶段，尚无绑定验收的业务故事。</p>
        {hasStories ? (
          <p>可在顶部「联调业务流」选择已有故事。</p>
        ) : (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onGenerateScenario}
            disabled={!onGenerateScenario}
          >
            AI 生成验收场景
          </Button>
        )}
      </>
    );
  } else if (kind === 'uncompiled_story') {
    content = (
      <>
        <p>当前故事尚无可执行的验收前缀。</p>
        {progress?.frontierCategory === 'modeling' &&
          frontier !== undefined && (
            <>
              <p>先澄清第 {frontier} 步的模型规范。</p>
              {!!frontierGaps?.length && (
                <ul className="list-disc ps-4">
                  {[...new Set(frontierGaps)].map((gap) => (
                    <li key={gap}>{gap}</li>
                  ))}
                </ul>
              )}
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => onJumpToStep(frontier)}
              >
                聚焦第 {frontier} 步规范缺口
              </Button>
            </>
          )}
        {rehearsal && flowId && (
          <>
            <p>
              可为第 {rehearsal.fromStep} 至 {rehearsal.toStep}{' '}
              步补充模拟演练数据。
            </p>
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={!onRehearsalPrefix}
              onClick={() => onRehearsalPrefix?.({ flowId, ...rehearsal })}
            >
              拟定演练数据（至第 {rehearsal.toStep} 步）
            </Button>
          </>
        )}
      </>
    );
  } else if (atOrBeyondFrontier && frontier !== undefined) {
    content = (
      <>
        <p>补齐验收前沿后，才能联调当前步骤。</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => onJumpToStep(frontier)}
          >
            聚焦前沿第 {frontier} 步
          </Button>
          {previousReadyStep !== undefined && (
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => onJumpToStep(previousReadyStep)}
            >
              切到前沿前一步联调
            </Button>
          )}
        </div>
      </>
    );
  } else {
    content = (
      <p>当前对象没有可联调的步骤。会话就绪后，可选择当前流中已编译的步骤。</p>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2 rounded-md border border-border bg-surface p-2 text-muted-foreground">
      {content}
    </div>
  );
}
