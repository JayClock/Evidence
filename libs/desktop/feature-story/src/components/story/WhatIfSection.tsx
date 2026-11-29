import { useEffect, useId, useRef, useState } from 'react';
import { Badge, Button, Textarea } from '@evidence-poc/desktop-ui-kit';
import type {
  WhatIfExpectedItem,
  WhatIfTrigger,
  WhatIfTriggerCategory,
} from '@evidence-poc/evidence-model-core';
import type { EvidenceKind } from '@evidence-poc/evidence-schema';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';

const requestGuidance: Partial<Record<EvidenceKind, string>> = {
  contract:
    '合同步骤记录双方的约定。请选择履约请求，查看约定在什么情况下触发。',
  fulfillment_confirmation:
    '履约确认记录已达成的履约结果。可在对应的履约请求上讲述异常故事。',
  other_evidence:
    '过程凭证用于佐证履约事实。可在对应的履约请求上讲述异常故事。',
};
const categories: Record<WhatIfTriggerCategory, string> = {
  missing_confirmation: '逾期未交',
  late_confirmation: '超期确认',
  deficit: '交付缺额',
};

type SandboxProps = {
  playback: StoryPlaybackController;
  onReviewRules?: () => void;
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
      <span id={`${id}-title`} className="flex flex-wrap items-center gap-2">
        <Badge>{categories[trigger.category]}</Badge>
        <strong>{trigger.label}</strong>
      </span>
      <span id={`${id}-summary`} className="max-w-full wrap-anywhere">
        {trigger.triggerSummary}
      </span>
      <ExpectedItems items={trigger.expectedItems} />
    </Button>
  );
}

function ExceptionStoryInput({
  playback,
  aiConfigured,
  onReviewRules,
}: SandboxProps & { aiConfigured: boolean }) {
  const id = useId();
  const [story, setStory] = useState('');
  const { extraction } = playback;
  const result = extraction?.result;
  if (!aiConfigured)
    return (
      <p className="text-evidence-muted">
        {playback.promotionRequest
          ? '尚未配置大模型，可手工填写已确认的处置约定。'
          : '尚未配置大模型，当前可查看本地判定与已有约定。'}
      </p>
    );
  return (
    <>
      <form
        aria-labelledby={`${id}-label`}
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void playback.extractExceptionStory(story);
        }}
      >
        <label htmlFor={id} id={`${id}-label`} className="font-medium">
          讲出接下来的异常故事
        </label>
        <p id={`${id}-help`} className="text-evidence-muted">
          现实里遇到这种情况，接下来谁会找谁、提出什么要求、凭什么确认处理完成？如果真实业务中这其实不算违约，也可以直接说明。
        </p>
        <Textarea
          id={id}
          aria-describedby={`${id}-help`}
          name="exceptionStory"
          required
          maxLength={4000}
          rows={3}
          value={story}
          onFocus={() => {
            if (playback.isPlaying) playback.togglePlaying();
          }}
          onChange={(event) => {
            setStory(event.target.value);
            if (result?.kind !== 'needs_clarification')
              playback.clearExtraction();
          }}
        />
        <Button
          className="self-start"
          type="submit"
          variant="default"
          loading={extraction?.loading}
          disabled={extraction?.loading || !story.trim()}
        >
          提取履约结构
        </Button>
      </form>
      {extraction?.error && (
        <p role="alert" className="text-destructive">
          {extraction.error.includes('已变化')
            ? '业务步骤或规则已变化，请刷新放映后重试。'
            : '未能提取履约结构。故事已保留，可重新提取。'}
        </p>
      )}
      {result?.kind === 'needs_clarification' && (
        <section aria-label="待补充的业务要素" className="flex flex-col gap-1">
          <h4 className="font-medium">请补充故事</h4>
          <ul className="list-disc ps-4">
            {result.missingPoints.map((point, i) => (
              <li key={i}>{point}</li>
            ))}
          </ul>
          <p role="status">{result.followUpPrompt}</p>
        </section>
      )}
      {result?.kind === 'rule_challenge' && (
        <section
          aria-label="原规则修正建议"
          className="flex flex-col items-start gap-2"
        >
          <h4 className="font-medium">原规则修正建议</h4>
          <p>{result.storySummary}</p>
          <dl className="grid gap-1">
            {playback.challengedRuleLabel && (
              <>
                <dt>涉及规则</dt>
                <dd>{playback.challengedRuleLabel}</dd>
              </>
            )}
            <dt>业务理由</dt>
            <dd>{result.rationale}</dd>
            <dt>建议达成条件</dt>
            <dd>{result.suggestedCondition}</dd>
            {result.missingEvidenceHint && (
              <>
                <dt>待核对的凭证</dt>
                <dd>{result.missingEvidenceHint}</dd>
              </>
            )}
          </dl>
          {onReviewRules && (
            <Button type="button" onClick={onReviewRules}>
              前往画布核对规则
            </Button>
          )}
        </section>
      )}
    </>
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
    <div className="flex flex-col items-start gap-2 border-y border-evidence-line py-3">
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
        <section aria-label="下游协同阻断">
          <h4 className="font-medium">下游协同阻断</h4>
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
  onOpenEntity,
  onPlayBranch,
}: SandboxProps & {
  aiConfigured: boolean;
  onOpenEntity?: (id: string) => void;
  onPlayBranch: StoryPlaybackController['selectFlow'];
}) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const jumpTarget = useRef<number | undefined>(undefined);
  const { whatIfCapability: capability, step, activeEvaluation } = playback;
  const sequence = step?.sequence;
  useEffect(() => {
    if (jumpTarget.current === undefined || jumpTarget.current !== sequence)
      return;
    jumpTarget.current = undefined;
    heading.current?.focus();
  }, [sequence]);
  if (!capability || !step) return null;
  const target =
    capability.status === 'not_applicable' ? capability.target : undefined;
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-evidence-line bg-evidence-surface p-3 text-evidence-ink"
    >
      <h3 id={headingId} tabIndex={-1} ref={heading} className="font-medium">
        What-If 业务沙盘
      </h3>
      {capability.status === 'not_applicable' ? (
        <>
          <p>
            {requestGuidance[step.entityKind] ?? '可在履约请求上查看异常处置。'}
          </p>
          {target ? (
            <div>
              {!target.hasTriggers && (
                <p className="mb-2 text-evidence-muted">
                  这项履约请求可直接讲述异常故事。
                </p>
              )}
              <Button
                type="button"
                onClick={() => {
                  jumpTarget.current = target.sequence;
                  playback.jumpToStep(target.sequence);
                }}
              >
                前往「{target.entityLabel}」
              </Button>
            </div>
          ) : (
            <p>本流程暂无可跳转的履约请求。</p>
          )}
        </>
      ) : (
        <>
          {capability.status === 'eligible' ? (
            <fieldset className="min-w-0">
              <legend className="mb-1 font-medium">临界触发点</legend>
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
              <p>
                当前履约请求未设截止期限或判定规则，可直接描述异常后的处置故事。
              </p>
              {onReviewRules &&
                playback.extraction?.result?.kind !== 'rule_challenge' && (
                  <Button type="button" size="xs" onClick={onReviewRules}>
                    在画布查看履约请求
                  </Button>
                )}
            </div>
          )}
          {playback.evaluationError && (
            <p role="alert">
              当前示例无法计算全部判定规则，请在画布核对规则绑定和前序凭证。
            </p>
          )}
          <TriggerVerdict
            playback={playback}
            onPlayBranch={onPlayBranch}
            onOpenEntity={onOpenEntity}
          />
          {playback.canTellException && (
            <ExceptionStoryInput
              key={`${playback.snapshotId}:${step.storyId}:${step.stepId}:${activeEvaluation?.trigger.id ?? ''}`}
              playback={playback}
              aiConfigured={aiConfigured}
              onReviewRules={onReviewRules}
            />
          )}
        </>
      )}
    </section>
  );
}
