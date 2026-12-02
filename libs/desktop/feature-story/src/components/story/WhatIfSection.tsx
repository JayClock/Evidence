import { useId } from 'react';
import { Badge, Button } from '@evidence-poc/desktop-ui-kit';
import type { WhatIfFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import type {
  WhatIfExpectedItem,
  WhatIfTrigger,
  WhatIfTriggerCategory,
} from '@evidence-poc/evidence-model-core';
import type { StoryWorkObjectKind } from '@evidence-poc/evidence-schema';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';

const requestGuidance: Partial<Record<StoryWorkObjectKind, string>> = {
  contract:
    '合同步骤记录双方的约定。请选择履约请求，查看约定在什么情况下触发。',
  fulfillment_confirmation:
    '履约确认记录已达成的履约结果。可在对应的履约请求上讲述异常故事。',
  other_evidence:
    '过程凭证用于佐证履约事实。可在对应的履约请求上讲述异常故事。',
  party: '主体建档用于登记参与方资料。可在对应的履约请求上查看异常处置。',
  thing: '业务对象建档用于登记基础标的资料。可在对应的履约请求上查看异常处置。',
};
const categories: Record<WhatIfTriggerCategory, string> = {
  missing_confirmation: '逾期未交',
  late_confirmation: '超期确认',
  deficit: '交付缺额',
};

type SandboxProps = {
  playback: StoryPlaybackController;
  onReviewRules?: () => void;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
};

function ExpectedItems({ items }: { items: readonly WhatIfExpectedItem[] }) {
  if (!items.length) return null;
  return (
    <span className="flex max-w-full flex-wrap items-baseline gap-1">
      <span>预期：</span>
      {items.map(({ id, label }) => (
        <Badge
          key={id}
          variant="outline"
          className="max-w-full whitespace-normal wrap-anywhere"
        >
          《{label}》
        </Badge>
      ))}
    </span>
  );
}

function TriggerCard({
  trigger,
  selected,
  onSelect,
}: {
  trigger: WhatIfTrigger;
  selected: boolean;
  onSelect: StoryPlaybackController['selectWhatIfTrigger'];
}) {
  const id = useId();
  return (
    <Button
      type="button"
      aria-pressed={selected}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-summary`}
      variant={selected ? 'secondary' : 'outline'}
      className="h-auto min-h-12 min-w-0 flex-auto flex-col items-start whitespace-normal px-2 py-1.5 text-start"
      onClick={() => onSelect(trigger)}
    >
      <span className="flex w-full items-start justify-between gap-2">
        <span
          id={`${id}-title`}
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
          <Badge>{categories[trigger.category]}</Badge>
          <strong>{trigger.label}</strong>
        </span>
        {!selected && (
          <span
            className="shrink-0 text-[10px] text-muted-foreground"
            aria-hidden="true"
          >
            切换
          </span>
        )}
      </span>
      <span id={`${id}-summary`} className="max-w-full wrap-anywhere">
        {trigger.triggerSummary}
      </span>
      <ExpectedItems items={trigger.expectedItems} />
    </Button>
  );
}

function TriggerVerdict({
  playback,
  onPlayBranch,
  onOpenEntity,
}: {
  playback: StoryPlaybackController;
  onPlayBranch: StoryPlaybackController['selectFlow'];
  onOpenEntity?: (id: string) => void;
}) {
  const { activeEvaluation, blockedScenes, breachedStep, modeledOutcomes } =
    playback;
  if (!activeEvaluation) return null;
  const {
    ruleOutcomes,
    unevaluatedRules,
    completionGap,
    structuralBreach,
    trigger,
  } = activeEvaluation;
  return (
    <div className="flex flex-col items-start gap-2 border-y border-border py-3">
      <ul aria-label="履约推演结论" className="flex flex-wrap gap-1.5">
        {structuralBreach && (
          <li>
            <Badge variant="destructive">
              {structuralBreach.kind === 'missing_confirmation'
                ? '缺少确认凭证（已逾期）'
                : '履约确认超时'}
            </Badge>
          </li>
        )}
        {ruleOutcomes.map(({ ruleId, kind, label, result }) => {
          const gap = completionGap?.ruleId === ruleId;
          const verdict = gap
            ? '完成落空，已逾期'
            : kind === 'breach'
              ? result
                ? '触发违约'
                : '未触发违约'
              : result
                ? '完成条件已达成'
                : '完成条件未达成';
          return (
            <li key={ruleId}>
              <Badge
                variant={
                  gap || (kind === 'breach' && result)
                    ? 'destructive'
                    : 'outline'
                }
                className="max-w-full whitespace-normal"
              >
                {label} · {verdict}
              </Badge>
            </li>
          );
        })}
        {unevaluatedRules?.map(({ ruleId, label }) => (
          <li key={ruleId}>
            <Badge variant="outline" className="max-w-full whitespace-normal">
              {label} · 当前示例无法判定
            </Badge>
          </li>
        ))}
      </ul>
      {structuralBreach && (
        <>
          <p>
            约定截止时间：
            <time dateTime={structuralBreach.deadline}>
              {trigger.deadlineDisplay ?? structuralBreach.deadline}
            </time>
          </p>
          <ExpectedItems items={structuralBreach.expectedItems} />
        </>
      )}
      {breachedStep !== undefined && (
        <section aria-label="受影响的后续步骤">
          <h4 className="font-medium">受影响的后续步骤</h4>
          {blockedScenes.size ? (
            <ul>
              {[...blockedScenes.values()].map(({ stepIndex, activity }) => (
                <li key={stepIndex}>
                  第 {stepIndex} 幕 · {activity.workObject.entityLabel}
                </li>
              ))}
            </ul>
          ) : (
            <p>本流程没有依赖这次交付的后续步骤。</p>
          )}
        </section>
      )}
      {modeledOutcomes.length > 0 && (
        <section aria-label="合同已有处置约定">
          <h4 className="font-medium">合同已有处置约定</h4>
          <ul className="flex flex-col gap-2">
            {modeledOutcomes.map(({ entity, condition, disposition, fork }) => (
              <li key={entity.id}>
                <p>
                  {condition && `${condition} · `}
                  {disposition}
                </p>
                {fork ? (
                  <Button
                    type="button"
                    size="xs"
                    onClick={() => onPlayBranch(fork.flowId)}
                  >
                    放映约定分支「{fork.flowTitle}」
                  </Button>
                ) : (
                  onOpenEntity && (
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => onOpenEntity(entity.id)}
                    >
                      在画布查看「{entity.label}」
                    </Button>
                  )
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Button type="button" size="xs" onClick={playback.resetSceneTrial}>
        恢复本幕正常流
      </Button>
    </div>
  );
}

export function WhatIfSection({
  playback,
  aiConfigured,
  onReviewRules,
  onDiscussWhatIf,
  onOpenEntity,
  onPlayBranch,
  onJumpToRequest,
  onConfigureAi,
}: SandboxProps & {
  onJumpToRequest: (sequence: number) => void;
  aiConfigured: boolean;
  onConfigureAi?: () => void;
  onOpenEntity?: (id: string) => void;
  onPlayBranch: StoryPlaybackController['selectFlow'];
}) {
  const {
    whatIfCapability: capability,
    step,
    activeEvaluation,
    activeWhatIfFocus,
  } = playback;
  if (!capability || !step) return null;
  if (capability.status === 'not_applicable') {
    const target = capability.target;
    return (
      target && (
        <>
          <p>
            {requestGuidance[step.entityKind] ?? '可在履约请求上查看异常处置。'}
          </p>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            onClick={() => onJumpToRequest(target.sequence)}
          >
            前往「{target.entityLabel}」
          </Button>
        </>
      )
    );
  }
  return (
    <>
      {capability.status === 'eligible' ? (
        <fieldset className="min-w-0">
          <legend className="mb-1 font-medium">违约触发条件</legend>
          <div className="flex flex-wrap gap-2">
            {capability.triggers.map((trigger) => (
              <TriggerCard
                key={trigger.id}
                trigger={trigger}
                selected={activeEvaluation?.trigger.id === trigger.id}
                onSelect={playback.selectWhatIfTrigger}
              />
            ))}
          </div>
        </fieldset>
      ) : (
        <div className="flex flex-col items-start gap-2">
          <p>当前履约请求暂无可计算的触发情境。</p>
          {onReviewRules && (
            <Button type="button" size="xs" onClick={onReviewRules}>
              在画布查看履约请求
            </Button>
          )}
        </div>
      )}
      {playback.evaluationError && (
        <p role="alert">
          当前示例无法计算全部判定规则，请在画布核对相关规则与前序凭证。
        </p>
      )}
      <TriggerVerdict
        playback={playback}
        onPlayBranch={onPlayBranch}
        onOpenEntity={onOpenEntity}
      />
      {activeWhatIfFocus &&
        (aiConfigured ? (
          <div className="flex flex-col items-start gap-2">
            <p className="text-muted-foreground">
              在画布 AI 对话中讲述异常后的处置，或核对原规则的业务依据。
            </p>
            <Button
              type="button"
              disabled={!onDiscussWhatIf}
              onClick={() => {
                playback.pause();
                onDiscussWhatIf?.(activeWhatIfFocus);
              }}
            >
              与 AI 探讨异常处置
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <p className="text-muted-foreground">
              配置大模型后，即可在画布中与 AI 探讨异常处置。
            </p>
            {onConfigureAi && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={onConfigureAi}
              >
                配置大模型
              </Button>
            )}
          </div>
        ))}
    </>
  );
}
