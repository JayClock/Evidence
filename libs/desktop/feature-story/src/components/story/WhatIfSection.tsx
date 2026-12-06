import { useId } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';
import type { WhatIfFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import type { WhatIfTrigger } from '@evidence-poc/evidence-model-core';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import type { StoryFork } from '../../state/storyForks';
import type { WhatIfCapability } from '../../state/whatIfCapability';
import type { RejectionStory } from '../../state/rejectionStories';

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
      variant="outline"
      className="h-auto min-h-12 min-w-0 flex-col items-start gap-0.5 px-2 py-1.5 text-start wrap-anywhere whitespace-normal aria-pressed:border-primary aria-pressed:bg-accent"
      onClick={() => onSelect(trigger)}
    >
      <strong id={`${id}-title`}>{trigger.label}</strong>
      <span id={`${id}-summary`} className="text-muted-foreground">
        {trigger.triggerSummary}
      </span>
    </Button>
  );
}

function RejectionLinks({
  stories,
  onOpen,
}: {
  stories: readonly RejectionStory[];
  onOpen: ((id: string) => void) | undefined;
}) {
  if (!stories.length) return null;
  return (
    <ul className="flex flex-col gap-1.5">
      {stories.map(({ id, title }) => (
        <li
          key={id}
          className="flex flex-wrap items-center justify-between gap-1.5 text-muted-foreground"
        >
          <span>已记录「{title}」</span>
          {onOpen ? (
            <Button
              type="button"
              size="xs"
              aria-label={`查看拒收场景「${title}」`}
              onClick={() => onOpen(id)}
            >
              查看拒收场景 <span aria-hidden="true">→</span>
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

type OutcomeProps = {
  availableForks: readonly StoryFork[];
  onOpenEntity?: (id: string) => void;
  onPlayBranch?: StoryPlaybackController['selectFlow'];
};
function AgreedOutcomes({
  modeledOutcomes,
  availableForks,
  onPlayBranch,
  onOpenEntity,
}: OutcomeProps & {
  modeledOutcomes: StoryPlaybackController['modeledOutcomes'];
}) {
  const entries = modeledOutcomes.map(
    ({ condition, disposition, entity, fork }) => ({
      id: entity.id,
      text: condition ? `${condition} → ${disposition}` : disposition,
      entity,
      flow: fork,
      step: fork?.steps.find((step) => !step.inherited),
    }),
  );
  const otherForks = availableForks.filter(
    ({ flow }) => !entries.some((entry) => entry.flow?.flowId === flow.flowId),
  );
  if (!entries.length && !otherForks.length) return null;
  return (
    <section
      aria-label="已约定的异常处置"
      className="flex flex-col gap-2 border-t border-border pt-2"
    >
      <h4 className="font-semibold">已约定的异常处置</h4>
      <ul className="flex min-w-0 flex-col gap-2">
        {[
          ...entries,
          ...otherForks.map(({ flow, step }) => ({
            id: flow.flowId,
            text: `分支故事 · ${flow.flowTitle}`,
            entity: undefined,
            flow,
            step,
          })),
        ].map(({ id, text, entity, flow, step }) => (
          <li
            key={id}
            className="flex flex-col items-start gap-1 wrap-anywhere"
          >
            <p>{text}</p>
            {flow
              ? onPlayBranch && (
                  <Button
                    type="button"
                    size="xs"
                    className="h-auto min-h-6 max-w-full whitespace-normal"
                    onClick={() => onPlayBranch(flow.flowId, step)}
                  >
                    放映「{flow.flowTitle}」
                  </Button>
                )
              : entity &&
                onOpenEntity && (
                  <Button
                    type="button"
                    size="xs"
                    className="h-auto min-h-6 max-w-full whitespace-normal"
                    onClick={() => onOpenEntity(entity.id)}
                  >
                    在画布查看「{entity.label}」
                  </Button>
                )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WhatIfSection({
  playback,
  capability,
  aiConfigured,
  onDiscussWhatIf,
  onConfigureAi,
  rejectionForks,
  onOpenRejection,
  ...outcomes
}: OutcomeProps & {
  playback: StoryPlaybackController;
  capability: WhatIfCapability;
  rejectionForks: readonly RejectionStory[];
  onOpenRejection: ((id: string) => void) | undefined;
  aiConfigured: boolean;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  onConfigureAi?: () => void;
}) {
  const { activeEvaluation, blockedScenes } = playback;
  const openEnded = capability.status === 'eligible' && !activeEvaluation;
  const triggers = capability.status === 'eligible' ? capability.triggers : [];
  const byTrigger = new Map<string | undefined, RejectionStory[]>();
  for (const story of rejectionForks) {
    const rule = story.forkedFrom?.triggerRuleRef;
    const target = rule
      ? triggers.findLast(({ targetedRuleId }) => targetedRuleId === rule)?.id
      : undefined;
    const matches = byTrigger.get(target) ?? [];
    matches.push(story);
    byTrigger.set(target, matches);
  }
  return (
    <>
      {capability.status === 'eligible' && (
        <fieldset className="min-w-0">
          <legend className="sr-only">选择一种异常假设</legend>
          <div className="flex flex-col gap-1.5">
            {triggers.map((trigger) => (
              <div key={trigger.id} className="flex flex-col gap-1.5">
                <TriggerCard
                  trigger={trigger}
                  selected={trigger.id === activeEvaluation?.trigger.id}
                  onSelect={playback.selectWhatIfTrigger}
                />
                <RejectionLinks
                  stories={byTrigger.get(trigger.id) ?? []}
                  onOpen={onOpenRejection}
                />
              </div>
            ))}
          </div>
        </fieldset>
      )}
      <RejectionLinks
        stories={byTrigger.get(undefined) ?? []}
        onOpen={onOpenRejection}
      />
      {playback.evaluationError && (
        <p role="alert">
          当前示例无法计算全部判定规则，请在画布核对相关规则与前序凭证。
        </p>
      )}
      {activeEvaluation && (
        <section
          aria-label="后续故事中断"
          className="border-t border-border pt-2"
        >
          <h4 className="font-semibold">后续故事中断</h4>
          {blockedScenes.size ? (
            <ul className="list-disc ps-4">
              {[...blockedScenes.values()].map(({ stepIndex, activity }) => (
                <li key={stepIndex}>
                  第 {stepIndex} 步 · {activity.workObject.entityLabel}
                </li>
              ))}
            </ul>
          ) : (
            <p>本流程后续步骤不受影响</p>
          )}
        </section>
      )}
      <AgreedOutcomes
        modeledOutcomes={playback.modeledOutcomes}
        {...outcomes}
      />
      {capability.status !== 'not_applicable' && (
        <div className="flex flex-col items-start gap-1.5">
          {aiConfigured ? (
            <>
              {openEnded && (
                <p className="text-muted-foreground">主动撤单等其他意外？</p>
              )}
              {capability.status === 'story_only' && (
                <p>可以直接描述一种业务意外，让 AI 一起续写异常分支。</p>
              )}
              <Button
                type="button"
                variant={openEnded ? 'outline' : 'default'}
                disabled={!onDiscussWhatIf}
                onClick={() => {
                  const focus = playback.beginWhatIfDiscussion();
                  if (focus) onDiscussWhatIf?.(focus);
                }}
              >
                和 AI 一起续写异常分支
              </Button>
            </>
          ) : (
            <>
              <p className="text-muted-foreground">
                配置大模型后，即可和 AI 一起续写异常分支。
              </p>
              {onConfigureAi && (
                <Button type="button" size="xs" onClick={onConfigureAi}>
                  配置大模型
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
