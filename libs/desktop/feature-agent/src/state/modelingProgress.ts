import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import { canonicalStepRef, isDomainId, isRecord } from '@evidence/schema';
import {
  evidenceToolNarrative,
  isEvidenceToolName,
  mutationTitle,
  normalizeEvidenceToolName,
} from '../components/agent/toolNarratives';
import { readToolResult } from './readToolResult';

export type ModelingEntry = {
  id: string;
  title: string;
  detail?: string;
  status: 'active' | 'done' | 'attention' | 'stale' | 'interrupted';
  target?: { flowId: string; stepKey?: string; revision: number };
};

type ReviewItem = { kind: 'assumption' | 'dispute'; id: string; title: string };

export type ModelingProgress = {
  summary: string;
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
const count = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : undefined;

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
  findings: readonly Finding[];
};

function checkOf(name: string, result: Fields): Check | undefined {
  const sensors = name === 'run_sensors';
  const report = sensors ? result : fields(result.sensorBlockers);
  const status = result.checkStatus;
  if (
    !sensors &&
    status !== 'blocked' &&
    status !== 'no-blockers' &&
    status !== 'unavailable'
  )
    return;
  const issues = records(report.issues);
  const unavailable =
    status === 'unavailable' ||
    report.unavailable === true ||
    (Array.isArray(report.unavailableSensors) &&
      report.unavailableSensors.length > 0);
  const blockingIssues = issues.filter(
    ({ severity }) => !sensors || severity === 'block',
  );
  const onlyUnavailable =
    blockingIssues.length > 0 &&
    blockingIssues.every(({ code }) => code === 'SENSOR_UNAVAILABLE');
  const blocked =
    status === 'blocked' ||
    (count(report.blockCount) ?? 0) > 0 ||
    blockingIssues.length > 0;
  if (blocked && !onlyUnavailable && status !== 'unavailable') {
    const findings = new Map<string, Finding>();
    for (const issue of blockingIssues) {
      if (issue.code === 'SENSOR_UNAVAILABLE') continue;
      const detail = text(issue.message);
      if (!detail) continue;
      // The MCP mutation receipt omits issueId; use the public finding fields
      // it shares with run_sensors so both receipts identify the same block.
      const key = JSON.stringify([
        issue.code,
        issue.targetNodeId,
        issue.contextRef,
        detail,
      ]);
      // The frontier ID identifies a flow, but reports only the local step ID,
      // which may be reused by multiple resolved occurrences in that flow.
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
      kind: 'blocked',
      findings: [...findings.values()],
      omitted: Math.max(
        0,
        (count(report.blockCount) ?? blockingIssues.length) - findings.size,
      ),
    };
  }
  return {
    kind:
      unavailable ||
      onlyUnavailable ||
      (sensors &&
        (report.passed === false ||
          (!Array.isArray(report.issues) && count(report.blockCount) !== 0)))
        ? 'unavailable'
        : 'no-blockers',
    findings: [],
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
      title: '检查结论已过期',
      status: 'stale',
      detail: '请在当前故事修订重新检查。',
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
    const checkEntry: ModelingEntry = {
      id: scope ? `check:${scope}` : 'check',
      title: `${scope ? '所选范围' : ''}一致性检查${state}`,
      detail: resolvedByScope
        ? '原阻塞已在后续范围检查中解除。'
        : check.kind === 'blocked'
          ? check.omitted
            ? '另有 ' + check.omitted + ' 项阻塞未列出，请重新检查完整模型。'
            : '还有业务规则或样本约束需要核对。'
          : check.kind === 'no-blockers'
            ? '仅表示本次检查没有发现阻塞，不等于故事已回放。'
            : '没有完整的检查结论，请重新检查。',
      status:
        resolvedByScope || check.kind === 'no-blockers' ? 'done' : 'attention',
    };
    entries.set(checkEntry.id, checkEntry);
  }
  for (const { key, detail, flowId } of findings.values()) {
    entries.set(`finding:${key}`, {
      id: `finding:${key}`,
      title: '需核对的业务问题',
      detail,
      status: 'attention',
      target: flowId ? { flowId, revision } : undefined,
    });
  }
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
  let latestWrite: ModelingEntry | undefined;
  let hasSavedChange = false;
  let latestWriteUnchanged = false;
  let latestWriteConfirmed = false;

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
    const receiptRevision = count(
      write ? result.revision : result.documentRevision,
    );
    // A cancelled/failed review can roll back staged revisions, which may later be reused.
    const current = receiptRevision === revision && !interruption;
    const obsolete =
      receiptRevision !== undefined && receiptRevision !== revision;
    const awaitingCanvas =
      running && receiptRevision !== undefined && receiptRevision > revision;
    const failed =
      part.isError ||
      fields(part.result).isError === true ||
      result.success === false ||
      Boolean(result.error || result.resolutionError);
    const saved = write && !failed && result.saveStatus === 'saved';
    const noChange =
      write &&
      !failed &&
      result.undoable === false &&
      (saved || result.success === true);
    hasSavedChange ||= saved && current && !noChange;
    const pending = part.result === undefined && !failed;
    const check = !failed ? checkOf(name, result) : undefined;

    if (check && (saved || name === 'run_sensors')) {
      if (current) {
        const scope = name === 'run_sensors' ? text(args.scope) : undefined;
        if (!scope) checks.clear();
        checks.delete(scope);
        checks.set(scope, check);
      } else if (obsolete && !awaitingCanvas) staleCheck = true;
      if (name === 'run_sensors' && (current || (obsolete && !awaitingCanvas)))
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
    let status: ModelingEntry['status'];
    let detail: string | undefined;
    if (failed && result.stale === true) {
      status = 'stale';
      detail = '原定位已失效，请从当前故事重新选择。';
    } else if (failed) {
      status = 'attention';
      detail = write
        ? '这次操作没有确认写入；请核对输入后重试。'
        : '未能取得结果；请核对对象后重试。';
    } else if (pending || (interruption && resultValue == null)) {
      status = running ? 'active' : 'interrupted';
      detail = running
        ? undefined
        : '没有收到完成回执，不能确认这项操作的结果。';
    } else if (awaitingCanvas && (saved || check)) {
      status = 'active';
      detail = saved
        ? '已收到写入回执，等待画布同步。'
        : '已收到检查回执，等待画布同步。';
    } else if (obsolete || (saved && interruption)) {
      status = 'stale';
      detail = saved
        ? '有写入回执，但未确认属于当前故事修订。请核对故事变化。'
        : '结果属于其他修订，请在当前修订重新检查。';
    } else if (noChange) {
      status = 'done';
      detail = '模型没有变化。';
    } else if (saved) {
      status = 'done';
      detail = current
        ? '模型变更已保存。'
        : '有写入回执，但缺少可核对的修订号。';
    } else if (
      write ||
      name === 'run_sensors' ||
      resultValue == null ||
      resultValue === ''
    ) {
      status = 'attention';
      detail = write
        ? '没有可核对的保存回执。'
        : '检查结果不可用，不能确认已通过。';
    } else if (name === 'scan_model_health') {
      const matched = count(result.matchedIssueCount);
      status = matched === 0 ? 'done' : 'attention';
      detail =
        matched === undefined
          ? '未取得可核对的体检结果。'
          : `本次体检返回 ${matched} 项待澄清线索。`;
    } else if (name === 'evaluate_rule_or_scenario') {
      status = 'done';
      detail = '已返回推演结果；不等于离线故事回放或真实 HTTP 验收。';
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
        latestWrite = entry;
        latestWriteUnchanged = noChange;
        latestWriteConfirmed = current && saved;
      }
    };
    const add = (entry: ModelingEntry) => {
      entries.delete(entry.id);
      entries.set(entry.id, entry);
      return entry;
    };
    if (!subjects?.size) {
      const entry = add({ id, title, detail, status });
      rememberWrite(entry);
      continue;
    }
    const replayed =
      saved && current && check?.kind === 'no-blockers'
        ? storyRehearsals(result, revision)
        : undefined;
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
        title: `${narrative.title}《${storyTitle}》`,
        detail: replayed?.has(flowId)
          ? `${detail} 此故事已完成离线回放，不代表其他分支或真实 HTTP 验收。`
          : detail,
        status,
        target,
      });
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

  appendCheckEntries(entries, checks, revision, staleCheck);
  const rows = [...entries.values()];
  const active = rows.findLast(({ status }) => status === 'active');
  const attention = rows.findLast(({ status }) => status === 'attention');
  const current =
    active ??
    attention ??
    latestWrite ??
    rows.findLast(({ status }) => status === 'done') ??
    rows.at(-1);
  if (!current) return;
  let summary = current.title;
  if (interruption === 'cancelled') summary = '本轮已停止';
  else if (interruption) summary = '本轮未完整结束';
  else if (active) summary = `正在处理：${active.title}`;
  else if (attention)
    summary =
      (hasSavedChange ? '已有变更保存 · ' : '需核对：') + attention.title;
  else if (latestWrite) {
    if (latestWriteUnchanged)
      summary =
        latestWrite.title +
        (hasSavedChange ? ' · 本次无新变更' : ' · 无模型变更');
    else if (latestWriteConfirmed) summary = latestWrite.title + ' · 已保存';
    else summary = latestWrite.title + ' · 修订待核对';
  } else if (current.status === 'stale')
    summary = `需在当前修订核对：${current.title}`;
  return {
    summary,
    current,
    entries: rows,
    ...(review && { review, pending: review.length }),
  };
}
