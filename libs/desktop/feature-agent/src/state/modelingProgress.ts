import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import { canonicalStepRef, isDomainId, isRecord } from '@evidence/schema';
import {
  evidenceToolNarrative,
  isEvidenceToolName,
  mutationTitle,
  normalizeEvidenceToolName,
} from '../components/agent/toolNarratives';
import { readToolResult } from './readToolResult';
import { scenarioOutcome } from './scenarioOutcome';
import {
  modelRevision as count,
  readSensorOutcome,
  type SensorOutcome,
} from './sensorOutcome';
import { toolFailureDetail } from './toolFailureDetail';

export type ModelingEntry = {
  id: string;
  title: string;
  detail?: string;
  status: 'active' | 'done' | 'attention' | 'neutral' | 'stale' | 'interrupted';
  target?: { flowId: string; stepKey?: string; revision: number };
};

type ReviewItem = { kind: 'assumption' | 'dispute'; id: string; title: string };

export type ModelingProgress = {
  summary: string;
  activity?: string;
  saved: boolean;
  replayedStories: number;
  staticCheck?: 'blocked' | 'no-blockers' | 'unavailable' | 'stale';
  current: ModelingEntry;
  pending?: number;
  review?: readonly ReviewItem[];
  entries: readonly ModelingEntry[];
};

type Fields = Record<string, unknown>;
type ToolPart = Extract<
  Exclude<ThreadMessageLike['content'], string>[number],
  { type: 'tool-call' }
>;
const empty: Fields = {};
const fields = (value: unknown): Fields => (isRecord(value) ? value : empty);
const records = (value: unknown) =>
  Array.isArray(value) ? value.filter(isRecord) : [];
const text = (value: unknown) =>
  typeof value === 'string' ? value.trim() || undefined : undefined;

const reviewItems = (value: Fields): readonly ReviewItem[] => {
  const items = new Map<string, ReviewItem>();
  for (const [key, kind, titleField] of [
    ['assumptions', 'assumption', 'topic'],
    ['disputes', 'dispute', 'summary'],
  ] as const) {
    for (const item of records(value[key])) {
      const id = text(item.id);
      const title = text(item[titleField]);
      if (id && title) items.set(`${kind}:${id}`, { kind, id, title });
    }
  }
  return [...items.values()];
};

type Finding = {
  key: string;
  detail: string;
  contextRef?: string;
  flowId?: string;
};
type Check = {
  omitted?: number;
  kind: 'blocked' | 'no-blockers' | 'unavailable';
  automatic?: boolean;
  findings: readonly Finding[];
  detail?: string;
};

function progressCheck(outcome: SensorOutcome): Check {
  const findings = new Map<string, Finding>();
  for (const issue of outcome.issues) {
    if (issue.severity !== undefined && issue.severity !== 'block') continue;
    const detail = text(issue.message);
    if (!detail) continue;
    // Both receipt shapes share these fields, but only full reports include issueId.
    const key = JSON.stringify([
      issue.code,
      issue.targetNodeId,
      issue.contextRef,
      detail,
    ]);
    const owner = text(issue.issueId)?.match(
      /^audit_story_complexity:STORY_ACCEPTANCE_FRONTIER:([^#]+)#/u,
    )?.[1];
    findings.set(key, {
      key,
      detail,
      contextRef: text(issue.contextRef),
      flowId: owner && isDomainId(owner) ? owner : undefined,
    });
  }
  return {
    kind: outcome.kind,
    findings: [...findings.values()],
    omitted: outcome.unlistedCount,
    detail: outcome.detail,
  };
}

type StorySubject = {
  flowId: string;
  title: string;
  steps: readonly Fields[];
  removed: readonly string[];
};

function writtenStories(name: string, args: Fields) {
  const subjects = new Map<string, StorySubject>();
  const add = (story: Fields, edit?: Fields) => {
    const flowId = text(story.id) ?? text(edit?.storyId);
    if (!flowId) return;
    const patch = fields(edit?.steps);
    const removed = Array.isArray(patch.remove)
      ? patch.remove.filter((id): id is string => typeof id === 'string')
      : [];
    subjects.set(flowId, {
      flowId,
      title: text(story.title) ?? flowId,
      steps: Array.isArray(story.steps)
        ? records(story.steps)
        : records(patch.upsert),
      removed,
    });
  };
  if (name === 'spawn_variation_story') {
    add(fields(args.story));
    add(fields(args.journey));
  } else if (name === 'upsert_stories') {
    for (const edit of records(args.stories)) add(fields(edit.story), edit);
    for (const journey of records(args.journeys)) add(journey);
  } else if (name === 'delete_stories') {
    for (const ids of [args.storyIds, args.journeyIds])
      if (Array.isArray(ids)) for (const id of ids) add({ id });
  }
  return subjects;
}

function storyRehearsals(result: Fields, revision: number) {
  const stories = new Set<string>();
  for (const rehearsal of records(result.rehearsals)) {
    const id = text(rehearsal.storyId);
    if (
      id &&
      rehearsal.documentRevision === revision &&
      rehearsal.kind === 'offline-replay' &&
      (count(rehearsal.totalSteps) ?? 0) > 0
    )
      stories.add(id);
  }
  return stories;
}

const domainOperation: Readonly<Record<string, string>> = {
  create: '创建',
  update: '更新',
  delete: '删除',
  read: '查阅',
};

type ResolveLabel = (
  kind: 'story' | 'object',
  ref: string,
) => string | undefined;

function stepTitle(
  step: Fields,
  objectLabels: ReadonlyMap<string, string>,
  resolveLabel?: ResolveLabel,
) {
  const ref =
    text(step.workObjectRef) ??
    text(step.targetEntityRef) ??
    text(step.entityRef);
  const operation = text(step.operation);
  const action =
    text(step.activity) ??
    (operation ? domainOperation[operation] : undefined) ??
    (step.readKind ? '查阅' : '编辑步骤');
  return ref
    ? `${action}「${resolveLabel?.('object', ref) ?? objectLabels.get(ref) ?? ref}」`
    : `${action}「${text(step.id)}」`;
}

function toolCalls(content: Exclude<ThreadMessageLike['content'], string>) {
  const calls = new Map<
    string,
    { id: string; part: ToolPart; order?: number }
  >();
  for (const part of content) {
    if (part.type !== 'tool-call') continue;
    const id = part.toolCallId ?? `part:${calls.size}`;
    const previous = calls.get(id);
    if (previous?.part.result !== undefined && part.result === undefined)
      continue;
    calls.set(id, {
      id,
      part,
      order: count(fields(part.artifact).completionOrder),
    });
  }
  const ordered = [...calls.values()];
  // Some parallel calls finish in a different order than their assistant slots.
  // Historical transcripts without completion order retain their original order.
  return ordered.every(
    ({ part, order }) => part.result === undefined || order !== undefined,
  )
    ? ordered.sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity))
    : ordered;
}

function appendCheckEntries(
  entries: Map<string, ModelingEntry>,
  checks: ReadonlyMap<string | undefined, Check>,
  revision: number,
  staleCheck: boolean,
) {
  if (!checks.size && staleCheck) {
    entries.set('check:stale', {
      id: 'check:stale',
      title: '模型已更新，需重新检查',
      status: 'stale',
    });
  }
  const findings = new Map<string, Finding>();
  for (const [scope, check] of checks) {
    if (scope && check.kind !== 'unavailable') {
      for (const finding of findings.values()) {
        if (finding.contextRef === scope) findings.delete(finding.key);
      }
    }
    for (const finding of check.findings) findings.set(finding.key, finding);
  }
  let overall: ModelingProgress['staticCheck'] = staleCheck
    ? 'stale'
    : undefined;
  for (const [scope, check] of checks) {
    const resolvedByScope =
      !scope &&
      check.kind === 'blocked' &&
      !check.omitted &&
      check.findings.length > 0 &&
      check.findings.every(({ key }) => !findings.has(key));
    const state = resolvedByScope
      ? '已复核'
      : check.kind === 'blocked'
        ? '发现阻塞'
        : check.kind === 'no-blockers'
          ? '未发现阻塞'
          : '不可用';
    const optionalUnavailable = check.automatic && check.kind === 'unavailable';
    const checkEntry: ModelingEntry = {
      id: scope ? `check:${scope}` : 'check',
      title: optionalUnavailable
        ? '保存后静态检查未完成'
        : `${scope ? '所选范围' : ''}一致性检查${state}`,
      detail:
        resolvedByScope || optionalUnavailable
          ? undefined
          : check.omitted
            ? `另有 ${check.omitted} 项阻塞，请检查完整模型。`
            : check.detail,
      status:
        resolvedByScope || check.kind === 'no-blockers'
          ? 'done'
          : optionalUnavailable
            ? 'neutral'
            : 'attention',
    };
    entries.set(checkEntry.id, checkEntry);
    const outcome = resolvedByScope ? 'no-blockers' : check.kind;
    if (outcome === 'blocked' || overall !== 'blocked') overall = outcome;
  }
  for (const { key, detail, flowId } of findings.values()) {
    entries.set(`finding:${key}`, {
      id: `finding:${key}`,
      title: detail,
      status: 'attention',
      target: flowId ? { flowId, revision } : undefined,
    });
  }
  return overall;
}

/** Projects only public, tool-backed facts; assistant reasoning is not a receipt. */
export function projectModelingProgress(
  message: ThreadMessageLike,
  revision: number,
  resolveLabel?: ResolveLabel,
): ModelingProgress | undefined {
  if (message.role !== 'assistant' || typeof message.content === 'string')
    return;
  const running = message.status?.type === 'running';
  const interruption =
    message.status?.type === 'incomplete' ? message.status.reason : undefined;
  const entries = new Map<string, ModelingEntry>();
  const checks = new Map<string | undefined, Check>();
  const objectLabels = new Map<string, string>();
  const stepLabels = new Map<string, string>();
  const storyLabels = new Map<string, string>();
  let staleCheck = false;
  let review: readonly ReviewItem[] | undefined;
  let latestWrite: { entry: ModelingEntry; saved: boolean } | undefined;
  let hasSavedChange = false;
  const replayByReceipt = new Map<string, ReadonlySet<string>>();
  const replayedStories = new Set<string>();
  const writesByReceipt = new Map<string, Map<string, ModelingEntry>>();

  for (const { id, part } of toolCalls(message.content)) {
    const rawName = text(fields(part.artifact).rawToolName) ?? part.toolName;
    const server = /\bmcp__([^/\s]+?)__/iu.exec(rawName)?.[1];
    if (server && !/^evidence[-_]mcp$/iu.test(server)) continue;
    const name = normalizeEvidenceToolName(part.toolName);
    if (
      !isEvidenceToolName(name) ||
      name === 'get_app_state' ||
      name === 'get_canvas_screenshot'
    )
      continue;
    const narrative = evidenceToolNarrative(name);
    if (narrative.category === 'delivery') continue;
    const write = narrative.category === 'write';
    const args = fields(readToolResult(part.args ?? part.argsText));
    const resultValue = readToolResult(part.result);
    const result = fields(resultValue);
    const sensorCall = name === 'run_sensors';
    const recheck =
      sensorCall &&
      (typeof args.receiptId === 'string' ||
        fields(result.check).stage === 'recheck');
    const failed =
      part.isError ||
      fields(part.result).isError === true ||
      result.success === false ||
      Boolean(result.error || result.resolutionError);
    // External ACP clients can forward just the operation journal entry.
    // Only a matching persisted commit identifies a saved model revision.
    const operation = fields(result.operation);
    const committedRevision =
      write &&
      result.saveStatus === undefined &&
      operation.operator === name &&
      operation.status === 'committed' &&
      text(operation.operationId) &&
      text(operation.sourceDigest)
        ? count(operation.revision)
        : undefined;
    const saved =
      write &&
      !failed &&
      (result.saveStatus === 'saved' || committedRevision !== undefined);
    const pending = part.result === undefined && !failed;
    const sensorOutcome =
      !failed && !pending && (sensorCall || (saved && result.checkStatus))
        ? readSensorOutcome(
            sensorCall ? (recheck ? 'recheck' : 'direct') : 'post-save',
            result,
            args.receiptId,
          )
        : undefined;
    const receiptRevision =
      sensorOutcome?.revision ??
      (write
        ? (committedRevision ??
          count(result.submittedRevision) ??
          count(result.revision))
        : !recheck
          ? count(result.documentRevision)
          : undefined);
    // A cancelled/failed review can roll back staged revisions, which may later be reused.
    const current = receiptRevision === revision && !interruption;
    const obsolete =
      receiptRevision !== undefined && receiptRevision !== revision;
    const awaitingCanvas =
      running && receiptRevision !== undefined && receiptRevision > revision;
    const noChange =
      write &&
      !failed &&
      (result.saveStatus === 'unchanged' ||
        (result.undoable === false &&
          (saved ||
            (result.saveStatus === undefined && result.success === true))));
    hasSavedChange ||= saved && current && !noChange;
    const unverifiedCheck = sensorCall && receiptRevision === undefined;
    const receiptCheck = fields(result.check);
    const reportIssues = fields(result.sensorBlockers).issues;
    const verifiedReplay =
      !failed &&
      current &&
      (saved ||
        (recheck &&
          typeof args.receiptId === 'string' &&
          args.receiptId === result.receiptId)) &&
      (sensorOutcome?.kind === 'no-blockers' ||
        (receiptCheck.checkedRevision === revision &&
          (receiptCheck.reasonCode === 'blocking-issues' ||
            receiptCheck.reasonCode === 'blocking-issues-incomplete' ||
            receiptCheck.reasonCode === 'sensors-unavailable') &&
          Array.isArray(reportIssues) &&
          reportIssues.every(isRecord)));
    const check: Check | undefined =
      sensorCall && (failed || (sensorOutcome && unverifiedCheck))
        ? {
            kind: 'unavailable',
            findings: [],
            detail: failed
              ? toolFailureDetail(result, false)
              : (sensorOutcome?.detail ?? '请重新检查。'),
          }
        : sensorOutcome && {
            ...progressCheck(sensorOutcome),
            automatic: !sensorCall,
          };

    if (check && !interruption) {
      const scope = sensorCall && !recheck ? text(args.scope) : undefined;
      const previous = checks.get(scope);
      if (current || unverifiedCheck) {
        if (check.kind === 'unavailable' && previous?.kind === 'blocked') {
          if (sensorCall)
            checks.set(scope, { ...previous, detail: check.detail });
        } else if (
          !(
            check.automatic &&
            check.kind === 'unavailable' &&
            previous?.kind === 'no-blockers'
          )
        ) {
          if (!scope && check.kind !== 'unavailable') checks.clear();
          checks.delete(scope);
          checks.set(scope, check);
        }
      } else if (obsolete && !awaitingCanvas) staleCheck = true;
      if (
        recheck &&
        current &&
        (verifiedReplay || check.kind !== 'unavailable')
      ) {
        const receiptId = text(result.receiptId);
        if (receiptId)
          replayByReceipt.set(
            receiptId,
            verifiedReplay ? storyRehearsals(result, revision) : new Set(),
          );
      }
      if (
        sensorCall &&
        (current || (obsolete && !awaitingCanvas) || unverifiedCheck)
      )
        continue;
    }
    if (saved && current)
      review = isRecord(result.pendingReview)
        ? reviewItems(result.pendingReview)
        : undefined;

    const changes = records(result.changes);
    for (const item of [
      fields(result.entity),
      ...changes,
      ...records(result.createdEntities),
      ...records(result.items),
    ]) {
      const label = text(item.label) ?? text(item.key);
      if (label)
        for (const ref of [text(item.id), text(item.key)])
          if (ref) objectLabels.set(ref, label);
    }
    let publicObject =
      text(fields(result.entity).label) ?? text(fields(result.rule).label);
    if (name === 'trace_evidence' && !publicObject) {
      const anchor = text(args.anchorEvidenceRef);
      publicObject = anchor && (objectLabels.get(anchor) ?? anchor);
    } else if (name === 'grow_fulfillment' && !publicObject) {
      const pairs = records(args.fulfillmentPairs);
      const pair = pairs.length === 1 ? pairs[0] : undefined;
      const reference = text(pair?.requestRef) ?? text(args.contractContextRef);
      publicObject =
        text(fields(pair?.request).label) ??
        (reference && (objectLabels.get(reference) ?? reference));
    } else if (name === 'mutate_rules' && !publicObject) {
      const edits = records(args.upsert);
      const edit = edits.length === 1 ? edits[0] : undefined;
      publicObject =
        text(fields(edit?.rule).label) ?? text(fields(edit?.patch).label);
    }
    for (const story of [fields(result.story), fields(result.journey)]) {
      const id = text(story.id);
      const label = text(story.title);
      if (id && label) storyLabels.set(id, label);
    }
    const storyRef =
      name === 'inspect_story' || name === 'evaluate_rule_or_scenario'
        ? text(args.storyId)
        : undefined;
    const storyLabel = storyRef
      ? (storyLabels.get(storyRef) ?? storyRef)
      : undefined;
    const title = publicObject
      ? `${narrative.title}「${publicObject}」`
      : write
        ? mutationTitle(narrative.title, args, result, changes)
        : storyLabel
          ? `${narrative.title}《${storyLabel}》`
          : narrative.title;
    const subjects = write ? writtenStories(name, args) : undefined;
    let entryTitle = title;
    let outcomeLabel: string | undefined;
    let status: ModelingEntry['status'];
    let detail: string | undefined;
    if (failed) {
      status = result.stale === true ? 'stale' : 'attention';
      outcomeLabel = write ? '未确认保存' : '失败';
      detail = toolFailureDetail(result, write);
    } else if (pending || (interruption && resultValue == null)) {
      status = running ? 'active' : 'interrupted';
      detail = running ? narrative.running : '未收到结果。';
    } else if (awaitingCanvas && (saved || check)) {
      status = 'active';
      detail = '正在同步画布。';
    } else if (obsolete || (saved && interruption)) {
      status = 'stale';
      detail = saved ? '请核对当前模型。' : '模型已更新，请重新检查。';
    } else if (noChange) {
      status = 'done';
      outcomeLabel = hasSavedChange ? '本次无新变更' : '无模型变更';
    } else if (saved && current) {
      status = 'done';
    } else if (
      write ||
      sensorCall ||
      resultValue == null ||
      resultValue === ''
    ) {
      status = 'attention';
      detail = write ? '请核对保存状态。' : '请重新检查。';
      outcomeLabel = write
        ? '保存待确认'
        : sensorCall
          ? '结果不可用'
          : '暂无结果';
    } else if (name === 'scan_model_health') {
      const matched = count(result.matchedIssueCount);
      status = matched === 0 ? 'done' : 'attention';
      const outcome =
        matched === undefined
          ? '结果不可用'
          : matched === 0
            ? '未发现待澄清项'
            : `${matched} 项待澄清`;
      entryTitle = `${title} · ${outcome}`;
      if (matched === undefined) detail = '请重新体检。';
    } else if (name === 'evaluate_rule_or_scenario') {
      const outcome = scenarioOutcome(result);
      status = outcome.detail ? 'attention' : 'done';
      entryTitle = storyLabel
        ? `《${storyLabel}》${outcome.label}`
        : outcome.label;
      detail = outcome.detail;
    } else {
      status = 'done';
      const reported = narrative.summarize?.(args, resultValue);
      detail =
        reported &&
        (name === 'match_business_archetype' ||
          name === 'get_modeling_bootstrap_context')
          ? `建模建议：${reported}`
          : reported;
    }

    const rationale = write && (text(result.rationale) ?? text(args.rationale));
    if (rationale)
      detail = `${detail ? `${detail} ` : ''}${saved ? '建模依据' : '拟定依据'}：${rationale}`;
    const rememberWrite = (entry: ModelingEntry) => {
      if (entry.status === 'done' && (saved || noChange)) {
        latestWrite = { entry, saved: saved && !noChange };
      }
    };
    const add = (entry: ModelingEntry) => {
      entries.delete(entry.id);
      entries.set(entry.id, entry);
      return entry;
    };
    if (!subjects?.size) {
      const entry = add({
        id,
        title: outcomeLabel ? `${entryTitle} · ${outcomeLabel}` : entryTitle,
        detail,
        status,
      });
      rememberWrite(entry);
      continue;
    }
    const writeReceiptId =
      saved && current ? text(result.receiptId) : undefined;
    const replayed = verifiedReplay
      ? storyRehearsals(result, revision)
      : undefined;
    if (replayed) {
      if (writeReceiptId) {
        if (!replayByReceipt.has(writeReceiptId))
          replayByReceipt.set(writeReceiptId, replayed);
      } else {
        for (const flowId of replayed) replayedStories.add(flowId);
      }
    }
    const receiptStories = writeReceiptId
      ? new Map<string, ModelingEntry>()
      : undefined;
    if (writeReceiptId && receiptStories)
      writesByReceipt.set(writeReceiptId, receiptStories);
    for (const {
      flowId,
      title: suppliedTitle,
      steps,
      removed,
    } of subjects.values()) {
      if (suppliedTitle !== flowId) storyLabels.set(flowId, suppliedTitle);
      const lookup = current ? resolveLabel : undefined;
      const storyTitle =
        lookup?.('story', flowId) ?? storyLabels.get(flowId) ?? flowId;
      const baseId = saved ? `story-write:${flowId}` : id + ':' + flowId;
      const target =
        saved && current && name !== 'delete_stories'
          ? { flowId, revision }
          : undefined;
      const entry = add({
        id: baseId,
        title: `${narrative.title}《${storyTitle}》${outcomeLabel ? ` · ${outcomeLabel}` : ''}`,
        detail:
          !writeReceiptId && replayed?.has(flowId)
            ? [detail, '已完成离线回放。'].filter(Boolean).join(' ')
            : detail,
        status,
        target,
      });
      if (target) receiptStories?.set(flowId, entry);
      rememberWrite(entry);
      for (const step of steps) {
        const stepId = text(step.id);
        if (!stepId) continue;
        const stepKey = canonicalStepRef(flowId, stepId);
        const label =
          text(step.activity) ||
          step.workObjectRef ||
          step.targetEntityRef ||
          step.entityRef
            ? stepTitle(step, objectLabels, lookup)
            : (stepLabels.get(stepKey) ??
              stepTitle(step, objectLabels, lookup));
        if (saved) stepLabels.set(stepKey, label);
        const sources = new Set<string>();
        if (Array.isArray(step.basedOn)) {
          for (const source of step.basedOn) {
            if (typeof source !== 'string') continue;
            const label = stepLabels.get(canonicalStepRef(flowId, source));
            if (label) sources.add(label);
          }
        }
        const narration = text(step.narration);
        add({
          id: `${baseId}#${stepId}`,
          title: `${label} · ${storyTitle}`,
          status,
          detail: sources.size
            ? `引用的上游步骤：${[...sources].join('、')}。`
            : narration
              ? `${saved ? '故事旁白' : '拟定旁白'}：${narration}`
              : undefined,
          target: target && { ...target, stepKey },
        });
      }
      for (const stepId of removed) {
        const entryId = `${baseId}#${stepId}`;
        add({
          id: entryId,
          title: `移除步骤「${stepId}」 · ${storyTitle}`,
          status,
        });
      }
    }
  }

  const staticCheck = appendCheckEntries(entries, checks, revision, staleCheck);
  for (const [receiptId, stories] of replayByReceipt) {
    const written = writesByReceipt.get(receiptId);
    for (const flowId of stories) {
      replayedStories.add(flowId);
      const entry = written?.get(flowId);
      if (entry && entries.get(entry.id) === entry) {
        entry.detail = [entry.detail, '已完成离线回放。']
          .filter(Boolean)
          .join(' ');
      } else if (!written) {
        const id = `replay:${flowId}`;
        const title =
          resolveLabel?.('story', flowId) ?? storyLabels.get(flowId);
        entries.set(id, {
          id,
          title: title ? `《${title}》已完成离线回放` : '故事已完成离线回放',
          status: 'done',
          target: { flowId, revision },
        });
      }
    }
  }
  const rows = [...entries.values()];
  const active = rows.findLast(({ status }) => status === 'active');
  const attention = rows.findLast(({ status }) => status === 'attention');
  const current =
    active ??
    attention ??
    latestWrite?.entry ??
    rows.findLast(({ status }) => status === 'done') ??
    rows.at(-1);
  if (!current) return;
  let summary = current.title;
  if (interruption === 'cancelled') summary = '本轮已停止';
  else if (interruption) summary = '本轮未完整结束';
  else if (active) summary = active.detail ?? active.title;
  else if (attention)
    summary =
      (hasSavedChange ? '已有变更保存 · ' : '需核对：') + attention.title;
  else if (latestWrite?.saved) summary = current.title + ' · 已保存';
  return {
    summary,
    activity: running ? (active ? summary : '等待 AI 继续回复…') : undefined,
    saved: hasSavedChange,
    replayedStories: replayedStories.size,
    staticCheck,
    current,
    entries: rows,
    ...(review && { review, pending: review.length }),
  };
}
