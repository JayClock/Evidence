import { useLayoutEffect, useMemo, useRef } from 'react';
import { toast } from '@evidence/desktop-ui-kit';
import { indexStoryReview } from '@evidence/model-core';
import type { ScopedComposerDrafts } from '@evidence/desktop-feature-agent';
import type { StoryQuestion } from '@evidence/desktop-contracts/agentIpc';
import { equalJsonData } from '@evidence/schema';
import {
  disputeStepIn,
  type TriageItem,
} from '@evidence/desktop-feature-story';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { ConversationMenuRow } from './StoryConversationMenu';
import type { EditorModeling } from './useEditorModeling';
import type { EditorPlayback } from './useEditorPlayback';
import {
  reviewScopeOf,
  type EditorReview,
  type ReviewSubject,
} from './useEditorReview';
import type { EditorSurfaces } from './useEditorSurfaces';

type StoryConversationTarget = {
  flowId: string;
  stepKey: string;
  label: string;
  subject?: ReviewSubject;
};

const scopeOf = ({ flowId, stepKey, subject }: StoryConversationTarget) =>
  subject ? reviewScopeOf(subject) : JSON.stringify(['story', flowId, stepKey]);

export const storyQuestionDraftScope = (scope: string) =>
  JSON.stringify(['story-question', scope]);

export function useStoryConversation({
  state,
  surfaces,
  modeling,
  playback,
  review,
  triage,
  otherLabel,
  ordinary,
  setReadOnly,
}: {
  state: EditorSessionState;
  surfaces: EditorSurfaces;
  modeling: EditorModeling;
  playback: EditorPlayback;
  review: EditorReview;
  triage?: readonly TriageItem[];
  otherLabel: string;
  ordinary: boolean;
  setReadOnly: (scope: string, enabled: boolean) => void;
}) {
  const { selectedFlowId, activeFlowStep } = surfaces;
  const flow = playback.localFlows.find(
    ({ flowId }) => flowId === selectedFlowId,
  );
  const step =
    flow?.source === 'authored' &&
    flow.steps.find(
      ({ sequence, origin }) =>
        sequence === activeFlowStep && (flow.journey || origin === 'local'),
    );
  const { scene, loading, stale } = playback.story;
  const fieldsReady =
    scene &&
    step &&
    !stale &&
    !loading &&
    scene.storyId === step.storyId &&
    scene.stepId === step.stepId &&
    scene.stepIndex === step.sequence;
  const reviewIndex = useMemo(
    () =>
      state.document.assumptions?.length
        ? indexStoryReview(state.document)
        : undefined,
    [state.document],
  );
  const receipt =
    flow && step
      ? { flowId: flow.flowId, stepKey: step.ref, label: '本步凭证' }
      : undefined;
  const choices: StoryConversationTarget[] = [];
  if (receipt && step) {
    choices.push(receipt);
    const binding = {
      flowId: receipt.flowId,
      step: { storyId: step.storyId, stepId: step.stepId },
      sequence: step.sequence,
    };
    for (const assumption of reviewIndex?.ownAssumptions(
      step.storyId,
      step.stepId,
    ) ?? []) {
      if (assumption.status !== 'ai_assumed') continue;
      const label = '口径 · ' + assumption.summary;
      choices.push({
        ...receipt,
        label,
        subject: {
          ...binding,
          label,
          target: { kind: 'assumption', id: assumption.id },
        },
      });
    }
    for (const item of triage ?? []) {
      if (
        item.kind !== 'dispute' ||
        item.processed ||
        item.stepKey !== step.ref
      )
        continue;
      const label = '争议 · ' + item.title;
      choices.push({
        ...receipt,
        label,
        subject: {
          ...binding,
          label,
          target: { kind: item.kind, id: item.id },
        },
      });
    }
    if (fieldsReady) {
      const { submittedFields, systemFields } = scene.documentCard;
      const fields = new Map(
        [...submittedFields, ...systemFields].map(({ name, label }) => [
          name,
          label,
        ]),
      );
      if (scene.timing.rawIso) fields.set('asOf', '演练时点');
      for (const [fieldName, label] of fields) {
        choices.push({
          ...receipt,
          label,
          subject: {
            ...binding,
            label,
            target: { kind: 'step', ...binding.step, fieldName },
          },
        });
      }
    }
  }

  const subject = review.subject;
  const reviewFlow = playback.localFlows.find(
    ({ flowId }) => flowId === subject?.flowId,
  );
  const reviewStep =
    subject?.step &&
    reviewFlow?.steps.find(
      ({ sequence, storyId, stepId }) =>
        sequence === subject.sequence &&
        storyId === subject.step?.storyId &&
        stepId === subject.step.stepId,
    );
  const current = subject
    ? reviewFlow &&
      reviewStep && {
        flowId: reviewFlow.flowId,
        stepKey: reviewStep.ref,
        label: subject.label,
        subject,
      }
    : ordinary
      ? receipt
      : undefined;
  const currentScope = current && scopeOf(current);
  const question: StoryQuestion | undefined =
    ordinary && !subject && receipt && step
      ? {
          flowId: receipt.flowId,
          origin: {
            storyId: step.storyId,
            stepId: step.stepId,
            sequence: step.sequence,
          },
          revision: state.persistenceRevision,
        }
      : undefined;
  const targets = useRef(new Map<string, StoryConversationTarget>());
  useLayoutEffect(() => {
    if (current && currentScope) targets.current.set(currentScope, current);
  }, [current, currentScope]);

  const resolve = (target: StoryConversationTarget) => {
    const flow = playback.localFlows.find(
      ({ flowId }) => flowId === target.flowId,
    );
    const step = flow?.steps.find(
      ({ ref, sequence, origin }) =>
        ref === target.stepKey &&
        (flow.journey || origin === 'local') &&
        (!target.subject || sequence === target.subject.sequence),
    );
    const item = target.subject?.target;
    if (!flow || !step) return;
    if (
      item?.kind === 'assumption' &&
      !reviewIndex
        ?.ownAssumptions(step.storyId, step.stepId)
        .some(({ id, status }) => id === item.id && status === 'ai_assumed')
    )
      return;
    if (item?.kind === 'dispute') {
      const dispute = state.document.disputes?.find(({ id }) => id === item.id);
      const steps = flow.journey
        ? flow.steps
        : flow.steps.filter(({ origin }) => origin === 'local');
      if (
        !dispute ||
        dispute.status === 'accepted' ||
        disputeStepIn(steps, dispute) !== step
      )
        return;
    }
    if (item?.kind === 'step' && item.fieldName) {
      const name = item.fieldName;
      const known =
        name === 'asOf'
          ? !!step.asOf
          : Object.hasOwn(step.values, name) ||
            Object.hasOwn(step.derivedAssertions ?? {}, name) ||
            state.graph
              .getEntity(step.entityId)
              ?.attributes?.some((attribute) => attribute.name === name);
      if (!known) return;
    }
    return { flow, step };
  };
  const titleOf = (target: StoryConversationTarget) => {
    const location = resolve(target);
    if (!location) return;
    const { flow, step } = location;
    return [
      flow.flowTitle,
      '第 ' + step.sequence + ' 步 · ' + step.entityLabel,
      target.subject?.label,
    ]
      .filter(Boolean)
      .join(' / ');
  };
  const select = (target?: StoryConversationTarget, readOnly?: boolean) => {
    if (!target || !resolve(target)) {
      toast.info('原讨论对象已变化或已处理，请重新选择。');
      modeling.focusComposer();
      return;
    }
    const scope = scopeOf(target);
    if (scope === currentScope) {
      if (readOnly !== undefined && !target.subject)
        setReadOnly(scope, readOnly);
      modeling.focusComposer();
      return;
    }
    const item = target.subject?.target;
    modeling.dismissComposerDraft();
    if (
      !playback.locate({
        flowId: target.flowId,
        stepKey: target.stepKey,
        item:
          item?.kind === 'assumption' || item?.kind === 'dispute'
            ? item
            : undefined,
        fieldName: item?.kind === 'step' ? item.fieldName : undefined,
        source: 'receipt',
      })
    )
      return;
    if (target.subject) review.openAfterNavigation(target.subject);
    else {
      if (readOnly !== undefined) setReadOnly(scope, readOnly);
      review.exit();
      modeling.focusComposer();
    }
  };
  const recent = (drafts: ScopedComposerDrafts): ConversationMenuRow[] => {
    const sent = new Map<
      string,
      { text: string; updatedAt: number; readOnly: boolean }
    >();
    const { messages, focusByMessageId } = modeling.agent;
    for (const message of messages) {
      if (message.role !== 'user' || typeof message.content !== 'string')
        continue;
      const focus = message.id && focusByMessageId.get(message.id);
      const discussion =
        focus && focus.kind === 'canvas' && focus.reviewDiscussion;
      const scope = discussion
        ? reviewScopeOf(discussion)
        : message.metadata?.custom?.composerScope;
      if (typeof scope === 'string')
        sent.set(scope, {
          text: message.content,
          updatedAt: message.createdAt?.getTime() ?? 0,
          readOnly: !!(focus && focus.kind === 'canvas' && focus.storyQuestion),
        });
    }
    const rows: (ConversationMenuRow & { updatedAt: number })[] = [];
    for (const [scope, target] of targets.current) {
      const label = titleOf(target);
      if (!label) continue;
      const questionScope = storyQuestionDraftScope(scope);
      const draft = drafts.get(scope);
      const questionDraft = target.subject
        ? undefined
        : drafts.get(questionScope);
      const last = sent.get(scope);
      const writableText = draft?.text.trim();
      const readOnlyText = questionDraft?.text.trim();
      if (draft && writableText)
        rows.push({
          scope,
          label,
          summary: '草稿 · ' + writableText,
          updatedAt: draft.updatedAt,
        });
      if (questionDraft && readOnlyText)
        rows.push({
          scope: questionScope,
          label: label + ' · 只读提问',
          summary: '草稿 · ' + readOnlyText,
          updatedAt: questionDraft.updatedAt,
        });
      if (!writableText && !readOnlyText && last)
        rows.push({
          scope: last.readOnly ? questionScope : scope,
          label: last.readOnly ? label + ' · 只读提问' : label,
          summary: last.text,
          updatedAt: last.updatedAt,
        });
    }
    return rows.sort((a, b) => b.updatedAt - a.updatedAt);
  };
  const answerSource = (messageId: string) => {
    const userId = messageId + ':user';
    const source = modeling.agent.storyAnswerSources.get(messageId);
    const focus = modeling.agent.focusByMessageId.get(userId);
    if (
      !source ||
      focus?.kind !== 'canvas' ||
      !focus.storyQuestion ||
      source.revision !== state.persistenceRevision ||
      source.revision !== state.session.revision() ||
      state.persistence.kind === 'conflict' ||
      state.reloadError ||
      !equalJsonData(focus.storyQuestion, {
        flowId: source.flowId,
        origin: source.origin,
        revision: source.revision,
      })
    )
      return;
    const flow = playback.localFlows.find(
      ({ flowId, source: kind }) =>
        flowId === source.flowId && kind === 'authored',
    );
    const findStep = (ref: StoryQuestion['origin']) =>
      flow?.steps.find(
        (step) =>
          step.sequence === ref.sequence &&
          step.storyId === ref.storyId &&
          step.stepId === ref.stepId &&
          (flow.journey || step.origin === 'local'),
      );
    const receipt = findStep(source.source);
    const origin = findStep(source.origin);
    if (!flow || !receipt || !origin) return;
    const { fieldName } = source.source;
    const attribute = state.graph
      .attributesOf(receipt.entityId)
      .find(({ name }) => name === fieldName);
    if (
      fieldName &&
      !(fieldName === 'asOf'
        ? receipt.asOf
        : attribute ||
          Object.hasOwn(receipt.values, fieldName) ||
          Object.hasOwn(receipt.derivedAssertions ?? {}, fieldName))
    )
      return;
    const label =
      (fieldName === 'asOf' ? '演练时点' : attribute?.label) ||
      fieldName ||
      receipt.entityLabel;
    return {
      flowId: flow.flowId,
      stepKey: receipt.ref,
      fieldName,
      label: '第 ' + receipt.sequence + ' 步 · ' + label,
      source: 'receipt' as const,
    };
  };
  return {
    question,
    resolved: !!current && !!resolve(current) && (!!subject || !!fieldsReady),
    hasNext:
      !!fieldsReady &&
      !!flow?.steps.some(
        (candidate) =>
          candidate.sequence > step.sequence &&
          (flow.journey || candidate.origin === 'local'),
      ),
    hasRules: !!fieldsReady && !!scene.engineeringXRay?.rules.length,
    answerSource,
    hasFields:
      !!fieldsReady &&
      choices.some(
        ({ subject }) =>
          subject?.target.kind === 'step' && !!subject.target.fieldName,
      ),
    currentScope,
    context:
      (current && titleOf(current)) ||
      (receipt && [titleOf(receipt), otherLabel].join(' / ')),
    fieldNotice:
      receipt && !fieldsReady
        ? loading
          ? '正在加载字段选项…'
          : '暂无法读取本步字段选项。'
        : undefined,
    choices: choices.map((target) => ({
      scope: scopeOf(target),
      label: target.label,
    })),
    selectChoice: (scope: string) =>
      select(choices.find((target) => scopeOf(target) === scope)),
    selectRecent: (scope: string) => {
      const target = targets.current.get(scope);
      if (target) {
        select(target, false);
        return;
      }
      const [kind, targetScope] = JSON.parse(scope) as [unknown, unknown];
      select(
        kind === 'story-question' && typeof targetScope === 'string'
          ? targets.current.get(targetScope)
          : undefined,
        true,
      );
    },
    recent,
    clear: () => targets.current.clear(),
  };
}
