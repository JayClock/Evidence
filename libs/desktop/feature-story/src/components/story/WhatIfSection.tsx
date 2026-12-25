import { useId } from 'react';
import { Button } from '@evidence/desktop-ui-kit';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type { WhatIfTrigger } from '@evidence/fulfillment';
import type { FlowStepTrace } from '@evidence/model-core';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import type { StoryFork } from '../../state/storyForks';
import type { WhatIfCapability } from '../../state/whatIfCapability';
import { SaveBusinessCounterexample } from './SaveBusinessCounterexample';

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
      step: fork?.steps.find((step) => step.origin === 'local'),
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
                    查看分支「{flow.flowTitle}」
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
  onSelectRequest,
  ...outcomes
}: OutcomeProps & {
  playback: StoryPlaybackController;
  capability?: WhatIfCapability;
  aiConfigured: boolean;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  onConfigureAi?: () => void;
  onSelectRequest?: (request: FlowStepTrace) => void;
}) {
  const { activeEvaluation, blockedScenes, isWhatIfRequest } = playback;
  const openEnded = capability?.status === 'eligible' && !activeEvaluation;
  const { scene } = playback;
  const conditions =
    scene?.engineeringXRay?.rules.filter(({ kind }) => kind === 'completion') ??
    [];
  const triggers = capability?.status === 'eligible' ? capability.triggers : [];
  const selectedTrigger = triggers.find(
    ({ id }) =>
      id ===
      (playback.selectedWhatIfTrigger ??
        playback.pendingWhatIfTrigger ??
        activeEvaluation?.trigger.id),
  );
  const expectedItems = new Set(
    (selectedTrigger ? [selectedTrigger] : triggers).flatMap(
      ({ expectedItems }) => expectedItems.map(({ label }) => label),
    ),
  );
  const requests = playback.whatIfRequests.filter(
    ({ ref }) => ref !== playback.step?.ref,
  );
  const { activeFlowId, businessRegression, step } = playback;
  const failedAttempts =
    activeEvaluation?.attempts?.filter(({ ok }) => !ok) ?? [];
  const businessResult = failedAttempts.some(
    ({ rejectionRuleId }) => !rejectionRuleId,
  )
    ? '执行失败'
    : failedAttempts.length
      ? '规则拒收'
      : activeEvaluation?.breached
        ? '判定违约'
        : activeEvaluation?.unevaluatedRules?.length
          ? '判定未完成'
          : '未判定违约';
  return (
    <>
      {onSelectRequest && requests.length > 0 && (
        <fieldset className="flex min-w-0 flex-col gap-1.5">
          <legend className="font-semibold">
            {isWhatIfRequest ? '切换履约申请' : '选择履约申请'}
          </legend>
          {requests.map((request) => {
            const act = playback.projection?.acts?.find(({ stepIndexes }) =>
              stepIndexes.includes(request.sequence),
            );
            const requestScene = playback.scenes.find(
              ({ stepIndex }) => stepIndex === request.sequence,
            );
            return (
              <Button
                key={request.ref}
                type="button"
                size="xs"
                variant="outline"
                className="h-auto justify-start whitespace-normal"
                onClick={() => onSelectRequest(request)}
              >
                {(act?.alias ?? request.instanceLabel) &&
                  `${act?.alias ?? request.instanceLabel} · `}
                {requestScene?.activity.actor.roleLabel &&
                  `${requestScene.activity.actor.roleLabel} · `}
                第 {requestScene?.localStepIndex ?? request.sequence} 步 ·{' '}
                {request.entityLabel}
              </Button>
            );
          })}
        </fieldset>
      )}
      {!isWhatIfRequest && requests.length === 0 && (
        <p>此流程中没有可定位的履约申请。</p>
      )}
      {isWhatIfRequest && !capability && (
        <p role="status">
          {playback.stepError
            ? '无法加载本步推演。请重试故事。'
            : '正在加载本步推演…'}
        </p>
      )}
      {conditions.map(({ id, label, description }) => (
        <p key={id} className="text-muted-foreground">
          守约条件 · {label}
          {description && ` · ${description}`}
        </p>
      ))}
      {expectedItems.size > 0 && (
        <p className="text-muted-foreground">
          所需凭证 · {[...expectedItems].join('、')}
        </p>
      )}
      {scene?.expectation && (
        <p className="text-muted-foreground">
          守约条件 · {scene.expectation.assignedToRoleLabel}提供《
          {scene.expectation.expectedWorkObject}》
          {scene.expectation.deadlineNotice &&
            ` · ${scene.expectation.deadlineNotice}`}
        </p>
      )}
      {capability?.status === 'story_only' && (
        <p className="text-muted-foreground">
          当前履约申请缺少可判定的异常条件。
        </p>
      )}
      {capability?.status === 'eligible' && (
        <fieldset className="min-w-0">
          <legend className="sr-only">选择一种异常假设</legend>
          <div className="flex flex-col gap-1.5">
            {triggers.map((trigger) => (
              <div key={trigger.id} className="flex flex-col gap-1.5">
                <TriggerCard
                  trigger={trigger}
                  selected={trigger.id === selectedTrigger?.id}
                  onSelect={playback.selectWhatIfTrigger}
                />
              </div>
            ))}
          </div>
        </fieldset>
      )}
      {playback.pendingWhatIfTrigger && <p role="status">正在推演…</p>}
      {playback.evaluationError && (
        <p role="alert">
          当前示例无法计算全部判定规则。执行失败 · {playback.evaluationError}
        </p>
      )}
      {activeEvaluation && (
        <section
          aria-label="后续故事中断"
          className="border-t border-border pt-2"
        >
          <h4 className="font-semibold">后续故事中断</h4>
          {activeEvaluation.trigger.mode === 'structural' && (
            <p className="text-muted-foreground">
              仅标出受影响环节，尚未校验具体金额、时点或条件规则。
            </p>
          )}
          {activeEvaluation.trigger.mode !== 'structural' && (
            <p>业务结果 · {businessResult}</p>
          )}
          {failedAttempts.map(
            (
              { entityRef, entityLabel, rejectionRuleId, ruleError, message },
              index,
            ) => (
              <p key={`${entityRef}:${index}`} className="wrap-anywhere">
                {entityLabel} ·{' '}
                {rejectionRuleId
                  ? `规则 ${rejectionRuleId} 拒收`
                  : ruleError
                    ? `规则执行失败 · ${ruleError}`
                    : `推演执行失败 · ${message ?? ''}`}
              </p>
            ),
          )}
          {activeEvaluation.ruleOutcomes.length > 0 && (
            <ul aria-label="执行规则判定" className="my-2 list-disc ps-4">
              {activeEvaluation.ruleOutcomes.map(
                ({ ruleId, label, result, description }) => (
                  <li key={ruleId}>
                    {label} ·{' '}
                    {result ? '判定成立（true）' : '判定未成立（false）'}
                    {description &&
                      description !== label &&
                      ` · ${description}`}
                  </li>
                ),
              )}
            </ul>
          )}
          {activeEvaluation.unevaluatedRules?.map(
            ({ ruleId, label, reason }) => (
              <p key={ruleId} className="text-muted-foreground">
                {label} · 未执行判定 · {reason}
              </p>
            ),
          )}
          {activeEvaluation.missingRemedy && (
            <p>{activeEvaluation.missingRemedy}</p>
          )}
          {blockedScenes.size ? (
            <ul aria-label="中断步骤" className="list-disc ps-4">
              {[...blockedScenes.values()].map(
                ({ stepIndex, localStepIndex, activity }) => (
                  <li key={stepIndex}>
                    第 {localStepIndex ?? stepIndex} 步 ·{' '}
                    {activity.workObject.entityLabel}
                  </li>
                ),
              )}
            </ul>
          ) : activeEvaluation.trigger.mode === 'structural' ||
            activeEvaluation.unevaluatedRules?.length ||
            failedAttempts.length ? (
            <p className="text-muted-foreground">当前推演未定位到中断步骤。</p>
          ) : (
            <p>本流程后续步骤不受影响</p>
          )}
        </section>
      )}
      {selectedTrigger &&
        selectedTrigger.mode !== 'structural' &&
        step &&
        activeFlowId &&
        businessRegression &&
        (activeEvaluation || playback.evaluationError) && (
          <SaveBusinessCounterexample
            key={JSON.stringify([
              playback.playbackScope,
              activeFlowId,
              step.ref,
              selectedTrigger.id,
            ])}
            {...businessRegression}
            flowId={activeFlowId}
            flowTitle={
              playback.flows.find(({ flowId }) => flowId === activeFlowId)
                ?.flowTitle ?? activeFlowId
            }
            stepRef={step.ref}
            entityLabel={step.entityLabel}
            trigger={selectedTrigger}
            evaluation={activeEvaluation}
          />
        )}
      <AgreedOutcomes
        modeledOutcomes={playback.modeledOutcomes}
        {...outcomes}
      />
      {capability && capability.status !== 'not_applicable' && (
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
                disabled={!onDiscussWhatIf || !!playback.pendingWhatIfTrigger}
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
