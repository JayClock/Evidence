import {
  ToolCardShell,
  type ThreadToolPart,
  type ToolCallMessagePartProps,
  type ToolCardStatus,
} from '@evidence/desktop-ui-chat';
import { Badge } from '@evidence/desktop-ui-kit';
import { isRecord } from '@evidence/schema';
import { createContext, useContext } from 'react';
import { readToolResult } from '../../state/readToolResult';
import { scenarioOutcome } from '../../state/scenarioOutcome';
import {
  readSensorOutcome,
  type SensorOutcome,
} from '../../state/sensorOutcome';
import { toolFailureDetail } from '../../state/toolFailureDetail';
import {
  evidenceToolNarrative,
  isEvidenceToolName,
  mutationTitle,
  normalizeEvidenceToolName,
} from './toolNarratives';

export const ToolPresentation = createContext<{
  engineeringLens: boolean;
  revision?: number;
}>({ engineeringLens: false });

type Summary = { status: ToolCardStatus; label: string };

function executionSummary({
  status,
  isError,
}: Pick<ThreadToolPart, 'status' | 'isError'>): Summary | undefined {
  if (status.type === 'incomplete' && status.reason === 'cancelled')
    return { status: 'cancelled', label: '已取消' };
  if (isError || status.type === 'incomplete')
    return { status: 'error', label: '失败' };
  if (status.type === 'running') return { status: 'running', label: '' };
  if (status.type === 'requires-action')
    return { status: 'warn', label: '待处理' };
  return undefined;
}

const severityBadges = {
  block: { label: '阻塞', variant: 'destructive' },
  warn: { label: '警告', variant: 'warning' },
  info: { label: '提示', variant: 'info' },
} as const;

const changeLabels = {
  added: '新增',
  modified: '修改',
  removed: '删除',
} as const;

function modelChanges(result: Record<string, unknown> | undefined) {
  if (Array.isArray(result?.changes)) return result.changes.filter(isRecord);
  // Older tool results identify newly created entities by their business key.
  if (Array.isArray(result?.createdEntities))
    return result.createdEntities.filter(isRecord).map(({ id, key }) => ({
      id,
      label: key,
      kind: 'entity',
      change: 'added',
    }));
  return [];
}

function sensorSummary(outcome: SensorOutcome, reminders: number): Summary {
  if (outcome.kind === 'unavailable')
    return { status: 'warn', label: '结果不可用' };
  if (outcome.kind === 'blocked')
    return {
      status: 'error',
      label: outcome.blockCount ? `${outcome.blockCount} 项阻塞` : '发现阻塞',
    };
  if (reminders) return { status: 'warn', label: `${reminders} 项提醒` };
  return { status: 'ok', label: '未发现阻塞' };
}

function healthSummary(
  issues: readonly Record<string, unknown>[] | undefined,
  matched: unknown,
): Summary {
  if (!issues) return { status: 'warn', label: '结果不可用' };
  const count = typeof matched === 'number' ? matched : issues.length;
  return count
    ? { status: 'warn', label: `发现 ${count} 项待澄清` }
    : { status: 'ok', label: '未发现缺口' };
}

function mutationSummary(
  changes: readonly Record<string, unknown>[],
  response: Record<string, unknown> | undefined,
): Summary {
  if (response?.saveStatus === 'staged' || response?.saveStatus === 'unknown')
    return { status: 'warn', label: '保存待确认' };
  if (response?.saveStatus === 'unchanged' || response?.undoable === false)
    return { status: 'ok', label: '无变更' };
  const counts = Object.entries(changeLabels).flatMap(([change, label]) => {
    const count = changes.filter((item) => item.change === change).length;
    return count ? [`${label} ${count}`] : [];
  });
  if (counts.length) return { status: 'ok', label: counts.join(' · ') };
  return response?.saveStatus === 'saved'
    ? { status: 'ok', label: '已保存' }
    : { status: 'warn', label: '保存待确认' };
}

function describeTool(
  part: Pick<ThreadToolPart, 'toolName' | 'args' | 'result'> &
    Partial<Pick<ThreadToolPart, 'status' | 'isError' | 'artifact'>>,
  revision?: number,
) {
  const toolName = normalizeEvidenceToolName(part.toolName);
  const rawToolName =
    isRecord(part.artifact) && typeof part.artifact.rawToolName === 'string'
      ? part.artifact.rawToolName
      : part.toolName;
  const server = /\bmcp__([^/\s]+?)__/iu.exec(rawToolName)?.[1];
  const known =
    isEvidenceToolName(toolName) &&
    (!server || /^evidence[-_]mcp$/iu.test(server));
  const narrative = evidenceToolNarrative(known ? toolName : '');
  const result = readToolResult(part.result);
  const response = isRecord(result) ? result : undefined;
  const toolError =
    response?.success === false ||
    Boolean(response?.error || response?.resolutionError) ||
    (isRecord(part.result) && part.result.isError === true);
  const sensor =
    known && toolName === 'run_sensors' && !toolError
      ? readSensorOutcome(
          typeof part.args.receiptId === 'string' ||
            (isRecord(response?.check) && response.check.stage === 'recheck')
            ? 'recheck'
            : 'direct',
          response ?? {},
          part.args.receiptId,
        )
      : undefined;
  const stale =
    revision !== undefined &&
    sensor?.revision !== undefined &&
    sensor.revision !== revision;
  const issues = sensor
    ? sensor.issues
    : Array.isArray(response?.issues)
      ? response.issues.filter(isRecord)
      : undefined;
  const changes =
    narrative.category === 'write' &&
    !toolError &&
    response?.saveStatus !== 'staged' &&
    response?.saveStatus !== 'unknown'
      ? modelChanges(response)
      : [];
  const toolTitle =
    narrative.category === 'write'
      ? mutationTitle(narrative.title, part.args, result, changes)
      : narrative.title;
  const execution =
    part.status &&
    executionSummary({ status: part.status, isError: part.isError });
  const findings =
    known && !execution && !toolError && !stale
      ? checkFindings(toolName, issues ?? [], response)
      : [];
  let summary: Summary;
  let detail: string | undefined;
  if (execution) summary = execution;
  else if (part.isError || toolError)
    summary = { status: 'error', label: '失败' };
  else if (stale) summary = { status: 'warn', label: '模型已更新' };
  else if (sensor) {
    summary = sensorSummary(sensor, findings.length);
    detail = sensor.unlistedCount
      ? `另有 ${sensor.unlistedCount} 项阻塞，请检查完整模型。`
      : sensor.detail;
  } else if (known && toolName === 'scan_model_health')
    summary = healthSummary(issues, response?.matchedIssueCount);
  else if (narrative.category === 'write')
    summary = mutationSummary(changes, response);
  else if (known && toolName === 'evaluate_rule_or_scenario') {
    const outcome = scenarioOutcome(response ?? {});
    summary = { status: outcome.detail ? 'warn' : 'ok', label: outcome.label };
    detail = outcome.detail;
  } else
    summary = {
      status:
        known && toolName === 'run_stage_gate' && response?.passed === false
          ? 'warn'
          : 'ok',
      label: narrative.summarize?.(part.args, result) ?? narrative.done,
    };
  if (stale && !execution) detail = '请重新检查。';
  else if (summary.status === 'error' && !findings.length && !detail)
    detail = toolFailureDetail(response ?? {}, narrative.category === 'write');
  return {
    known,
    narrative,
    findings,
    changes,
    response,
    rawToolName,
    summary,
    detail,
    checked: sensor && !stale && sensor.kind !== 'unavailable',
    title:
      summary.status === 'running'
        ? narrative.running
        : !known
          ? summary.status === 'error'
            ? '处理失败'
            : summary.label
          : toolName === 'evaluate_rule_or_scenario' && !execution && !toolError
            ? summary.label
            : `${toolTitle} · ${summary.label}`,
  };
}

export function toolResultNeedsAttention(
  toolName: string,
  result: unknown,
  revision?: number,
) {
  const { summary } = describeTool({ toolName, args: {}, result }, revision);
  return summary.status === 'warn' || summary.status === 'error';
}

export function summarizeEvidenceToolGroup(
  parts: readonly ThreadToolPart[],
  active: boolean,
  revision?: number,
) {
  if (active) {
    const index = parts.findLastIndex(
      ({ status }) => status.type === 'running',
    );
    return index < 0 ? '处理中…' : describeTool(parts[index], revision).title;
  }
  const tools = parts.map((part) => describeTool(part, revision));
  if (tools.length === 1) return tools[0].title;
  const counts = { write: 0, read: 0, check: 0, delivery: 0 };
  let attention = 0;
  for (const [
    index,
    {
      known,
      narrative: { category },
      summary: { status },
      checked,
    },
  ] of tools.entries()) {
    if (status !== 'ok') attention++;
    if (
      known &&
      (status === 'ok' ||
        checked ||
        (parts[index].status.type === 'complete' && category === 'delivery'))
    )
      counts[category]++;
  }
  const activities = [
    counts.write && `完成 ${counts.write} 项建模调整`,
    counts.read && `查阅 ${counts.read} 项上下文`,
    counts.check &&
      (counts.check === 1 ? '完成业务检查' : `完成 ${counts.check} 项业务检查`),
    counts.delivery &&
      (counts.delivery === 1
        ? '完成交付核验'
        : `完成 ${counts.delivery} 项交付核验`),
  ]
    .filter(Boolean)
    .join('，');
  return (
    [activities, attention ? `${attention} 项需关注` : '']
      .filter(Boolean)
      .join(' · ') || `${parts.length} 项操作`
  );
}

type Finding = {
  key: string;
  message: string;
  badge:
    | (typeof severityBadges)[keyof typeof severityBadges]
    | { label: '待澄清'; variant: 'warning' };
};

function checkFindings(
  toolName: string,
  issues: readonly Record<string, unknown>[],
  response: Record<string, unknown> | undefined,
): Finding[] {
  if (toolName === 'run_sensors') {
    const findings = new Map<string, Finding>();
    for (const [severity, badge] of Object.entries(severityBadges)) {
      for (const issue of issues) {
        const message =
          typeof issue.message === 'string' ? issue.message.trim() : '';
        // Compact receipt reports already contain blocking findings only.
        if (
          message &&
          (issue.severity ?? 'block') === severity &&
          !findings.has(message)
        )
          findings.set(message, { key: message, message, badge });
      }
    }
    return [...findings.values()];
  }
  if (toolName === 'scan_model_health')
    return issues.flatMap(({ id, message, question, title }, i) => {
      const detail = message ?? question ?? title;
      return typeof detail === 'string'
        ? [
            {
              key: typeof id === 'string' ? id : String(i),
              message: detail,
              badge: { label: '待澄清', variant: 'warning' },
            },
          ]
        : [];
    });
  if (toolName === 'run_stage_gate' && Array.isArray(response?.blockingReasons))
    return response.blockingReasons.flatMap((reason: unknown, i) =>
      typeof reason === 'string'
        ? [{ key: String(i), message: reason, badge: severityBadges.block }]
        : [],
    );
  return [];
}

function ChangeBadges({
  changes,
}: {
  changes: readonly Record<string, unknown>[];
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {changes.map(({ id, kind, label, change }) => {
        if (
          typeof label !== 'string' ||
          (change !== 'added' && change !== 'modified' && change !== 'removed')
        )
          return null;
        return (
          <Badge
            key={`${kind}-${id}`}
            className="max-w-full whitespace-normal wrap-anywhere"
            variant={
              change === 'added'
                ? 'success'
                : change === 'removed'
                  ? 'warning'
                  : 'info'
            }
          >
            {changeLabels[change]}
            {kind === 'relationship' ? '关系' : '概念'} · {label}
          </Badge>
        );
      })}
    </div>
  );
}

export function EvidenceToolCard(part: ToolCallMessagePartProps) {
  const { engineeringLens, revision } = useContext(ToolPresentation);
  const {
    title,
    summary,
    changes,
    findings,
    response,
    narrative,
    rawToolName,
    detail,
  } = describeTool(part, revision);
  const rationale =
    narrative.category === 'write'
      ? (part.args.rationale ?? response?.rationale)
      : undefined;
  return (
    <ToolCardShell
      title={title}
      status={summary.status}
      engineeringDetails={
        engineeringLens
          ? {
              toolName: rawToolName,
              args: part.argsText || part.args,
              result: part.result,
            }
          : undefined
      }
    >
      {typeof rationale === 'string' ||
      detail ||
      changes.length > 0 ||
      findings.length > 0 ? (
        <>
          {typeof rationale === 'string' && <p>{rationale}</p>}
          {detail && <p>{detail}</p>}
          {changes.length > 0 && <ChangeBadges changes={changes} />}
          {findings.length > 0 && (
            <ul className="space-y-1">
              {findings.map(({ key, badge, message }) => (
                <li key={key} className="flex items-start gap-1.5">
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                  <span className="min-w-0 wrap-anywhere">{message}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </ToolCardShell>
  );
}
