import { useId } from 'react';
import { Circle, CircleCheck, RotateCcw } from 'lucide-react';
import { Badge, Button } from '@evidence/desktop-ui-kit';
import type { WhatIfFocus } from '@evidence/desktop-contracts/agentIpc';
import type { WhatIfTrigger } from '@evidence/fulfillment';
import type { FlowStepTrace } from '@evidence/model-core';
import { businessStoryRoleLabel } from '../../model/storyPresentation';
import type { StoryPlaybackController } from '../../state/useStoryPlayback';
import type { StoryFork } from '../../state/storyForks';
import type { WhatIfCapability } from '../../state/whatIfCapability';
import { SaveBusinessCounterexample } from './SaveBusinessCounterexample';
import { TrialError } from './StoryTrialControls';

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
  const Indicator = selected ? CircleCheck : Circle;
  return (
    <Button
      type="button"
      aria-pressed={selected}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-summary`}
      variant="outline"
      className="h-auto min-h-14 min-w-0 justify-between gap-2.5 px-3 py-2 text-start wrap-anywhere whitespace-normal aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:text-primary"
      onClick={() => onSelect(trigger)}
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong id={`${id}-title`} className="text-control-md font-semibold">
          {trigger.label}
        </strong>
        <span id={`${id}-summary`} className="text-secondary-foreground">
          {trigger.triggerSummary}
        </span>
      </span>
      <Indicator
        aria-hidden="true"
        className={selected ? 'size-4' : 'size-4 text-border-strong'}
      />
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
      <h4 className="text-control-md font-semibold text-foreground">
        已约定的异常处置
      </h4>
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
                    className="h-auto max-w-full wrap-anywhere whitespace-normal"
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
                    className="h-auto max-w-full wrap-anywhere whitespace-normal"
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
  engineering = false,
  capability,
  aiConfigured,
  onDiscussWhatIf,
  onConfigureAi,
  onSelectRequest,
  onReset = playback.resetSceneTrial,
  ...outcomes
}: OutcomeProps & {
  playback: StoryPlaybackController;
  engineering?: boolean;
  capability?: WhatIfCapability;
  aiConfigured: boolean;
  onDiscussWhatIf?: (focus: WhatIfFocus) => void;
  onConfigureAi?: () => void;
  onSelectRequest?: (request: FlowStepTrace) => void;
  onReset?: () => void;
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
  const expectation = scene?.expectation;
  if (expectation) expectedItems.add(expectation.expectedWorkObject);
  const requests = playback.whatIfRequests.filter(
    ({ ref }) => ref !== playback.step?.ref,
  );
  const { activeFlowId, businessRegression, step } = playback;
  const failedAttempts =
    activeEvaluation?.attempts?.filter(({ ok }) => !ok) ?? [];
  const businessResult =
    !activeEvaluation ||
    activeEvaluation.trigger.mode ===
      'structural' ? null : failedAttempts.length ? (
      <Badge variant="destructive">
        {failedAttempts.some(({ rejectionRuleId }) => !rejectionRuleId)
          ? '执行失败'
          : '规则拒收'}
      </Badge>
    ) : activeEvaluation.breached ? (
      <Badge variant="destructive">判定违约</Badge>
    ) : activeEvaluation.unevaluatedRules?.length ? (
      <Badge variant="warning">判定未完成</Badge>
    ) : (
      <Badge variant="secondary">未判定违约</Badge>
    );
  return (
    <>
      {onSelectRequest && requests.length > 0 && (
        <fieldset className="flex min-w-0 flex-col gap-1.5">
          <legend className="text-control-md font-semibold text-foreground">
            {isWhatIfRequest ? '切换履约申请' : '选择履约申请'}
          </legend>
          {requests.map((request) => {
            const act = playback.projection?.acts?.find(({ stepIndexes }) =>
              stepIndexes.includes(request.sequence),
            );
            const requestScene = playback.scenes.find(
              ({ stepIndex }) => stepIndex === request.sequence,
            );
            const actor = requestScene?.activity.actor;
            const actorLabel =
              actor &&
              (engineering
                ? actor.roleLabel
                : businessStoryRoleLabel(actor, false));
            return (
              <Button
                key={request.ref}
                type="button"
                size="xs"
                variant="outline"
                className="h-auto justify-start text-start wrap-anywhere whitespace-normal"
                onClick={() => onSelectRequest(request)}
              >
                {(act?.alias ?? request.instanceLabel) &&
                  `${act?.alias ?? request.instanceLabel} · `}
                {actorLabel && `${actorLabel} · `}第{' '}
                {requestScene?.localStepIndex ?? request.sequence} 步 ·{' '}
                {request.entityLabel}
              </Button>
            );
          })}
        </fieldset>
      )}
      {!isWhatIfRequest && requests.length === 0 && (
        <p>此流程中没有可定位的履约申请。</p>
      )}
      {isWhatIfRequest &&
        !capability &&
        (playback.stepError ? (
          <TrialError
            title="加载失败"
            action="重试读取"
            onRetry={playback.retry}
          >
            无法加载本步推演。
          </TrialError>
        ) : (
          <p role="status">正在加载本步推演…</p>
        ))}
      {(conditions.length > 0 || expectedItems.size > 0) && (
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3 rounded-control bg-background p-3 [&_dt]:text-control-xs [&_dt]:font-medium [&_dt]:text-muted-foreground [&_dd]:mt-1 [&_dd]:text-control-md [&_dd]:font-semibold [&_dd]:text-foreground">
          {expectation?.deadlineNotice && (
            <div>
              <dt>履约期限</dt>
              <dd>{expectation.deadlineNotice}</dd>
            </div>
          )}
          {expectedItems.size > 0 && (
            <div>
              <dt>所需凭证</dt>
              <dd>{[...expectedItems].join('、')}</dd>
            </div>
          )}
          {expectation && (
            <div>
              <dt>履约方</dt>
              <dd>{expectation.assignedToRoleLabel}</dd>
            </div>
          )}
          {conditions.length > 0 && (
            <div className="col-span-full">
              <dt>守约条件</dt>
              {conditions.map(({ id, label, description }) => (
                <dd key={id}>
                  {label}
                  {description && ` · ${description}`}
                </dd>
              ))}
            </div>
          )}
        </dl>
      )}
      {capability?.status === 'story_only' && (
        <p className="text-muted-foreground">
          当前履约申请缺少可判定的异常条件。
        </p>
      )}
      {capability?.status === 'eligible' && (
        <fieldset className="min-w-0">
          <legend className="sr-only">选择一种异常假设</legend>
          <div className="mb-2 flex min-h-control-xs flex-wrap items-center justify-between gap-1">
            <h4 className="text-control-md font-semibold text-foreground">
              选择异常假设
            </h4>
            {selectedTrigger ? (
              <Button type="button" variant="ghost" size="xs" onClick={onReset}>
                <RotateCcw aria-hidden="true" className="size-3.5" />
                恢复正常流
              </Button>
            ) : (
              <span className="text-control-xs text-muted-foreground">
                选择后查看对后续步骤的影响
              </span>
            )}
          </div>
          <div className="flex flex-col gap-2">
            {triggers.map((trigger) => (
              <TriggerCard
                key={trigger.id}
                trigger={trigger}
                selected={trigger.id === selectedTrigger?.id}
                onSelect={playback.selectWhatIfTrigger}
              />
            ))}
          </div>
        </fieldset>
      )}
      {playback.pendingWhatIfTrigger && <p role="status">正在推演…</p>}
      {playback.evaluationError && selectedTrigger && (
        <TrialError
          title="推演失败"
          action="重新推演"
          onRetry={() => playback.selectWhatIfTrigger(selectedTrigger)}
        >
          当前示例无法计算全部判定规则。{playback.evaluationError}
        </TrialError>
      )}
      {activeEvaluation && (
        <section
          aria-label="后续故事中断"
          className="flex flex-col gap-2 border-t border-border pt-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-control-md font-semibold text-foreground">
              后续故事中断
            </h4>
            {businessResult}
          </div>
          {activeEvaluation.trigger.mode === 'structural' && (
            <p className="text-muted-foreground">
              仅标出受影响环节，尚未校验具体金额、时点或条件规则。
            </p>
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
              <p key={ruleId} className="text-warning">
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
                size="xs"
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
