import {
  ToolCardShell,
  type ThreadToolPart,
  type ToolCallMessagePartProps,
  type ToolCardStatus,
} from '@evidence/desktop-ui-chat';
import { Badge } from '@evidence/desktop-ui-kit';
import { isRecord } from '@evidence/schema';
import { createContext, useContext } from 'react';
import {
  evidenceToolNarrative,
  mutationTitle,
  normalizeEvidenceToolName,
} from './toolNarratives';

export const ToolEngineeringLens = createContext(false);

/** ACP and Pi may carry JSON in MCP text blocks instead of structured output. */
function readToolResult(result: unknown): unknown {
  if (isRecord(result)) {
    if (result.structuredContent !== undefined) return result.structuredContent;
    if (Array.isArray(result.content)) result = result.content;
  }
  if (Array.isArray(result) && result.length > 0) {
    const text = result.flatMap((part: unknown) => {
      if (typeof part === 'string') return [part];
      if (
        isRecord(part) &&
        part.type === 'text' &&
        typeof part.text === 'string'
      )
        return [part.text];
      return [];
    });
    if (text.length) result = text.join('\n');
  }
  if (typeof result !== 'string') return result;
  try {
    return JSON.parse(result);
  } catch {
    return result;
  }
}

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
    return { status: 'warn', label: '等待处理' };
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

function sensorSummary(issues: Record<string, unknown>[] | undefined): Summary {
  if (!issues) return { status: 'warn', label: '结果不可用' };
  const blocks = issues.filter(({ severity }) => severity === 'block').length;
  if (blocks) return { status: 'error', label: `${blocks} 项阻塞` };
  if (issues.length)
    return { status: 'warn', label: `0 错误 · ${issues.length} 提醒` };
  return { status: 'ok', label: '通过' };
}

function healthSummary(
  issues: Record<string, unknown>[] | undefined,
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
  undoable: unknown,
): Summary {
  const counts = Object.entries(changeLabels).flatMap(([change, label]) => {
    const count = changes.filter((item) => item.change === change).length;
    return count ? [`${label} ${count}`] : [];
  });
  return {
    status: 'ok',
    label: counts.join(' · ') || (undoable === false ? '无变更' : '已完成'),
  };
}

function describeTool(
  part: Pick<ThreadToolPart, 'toolName' | 'args' | 'result'> &
    Partial<Pick<ThreadToolPart, 'status' | 'isError'>>,
) {
  const toolName = normalizeEvidenceToolName(part.toolName);
  const narrative = evidenceToolNarrative(toolName);
  const result = readToolResult(part.result);
  const response = isRecord(result) ? result : undefined;
  const issues = Array.isArray(response?.issues)
    ? response.issues.filter(isRecord)
    : undefined;
  const changes = narrative.category === 'write' ? modelChanges(response) : [];
  const toolTitle =
    narrative.category === 'write'
      ? mutationTitle(narrative.title, part.args, result, changes)
      : narrative.title;
  const execution =
    part.status &&
    executionSummary({ status: part.status, isError: part.isError });
  let summary: Summary;
  if (execution) summary = execution;
  else if (response?.success === false || typeof response?.error === 'string')
    summary = { status: 'error', label: '失败' };
  else if (toolName === 'run_sensors') summary = sensorSummary(issues);
  else if (toolName === 'scan_model_health')
    summary = healthSummary(issues, response?.matchedIssueCount);
  else if (narrative.category === 'write')
    summary = mutationSummary(changes, response?.undoable);
  else
    summary = {
      status:
        toolName === 'run_stage_gate' && response?.passed === false
          ? 'warn'
          : 'ok',
      label: narrative.summarize?.(part.args, result) ?? narrative.done,
    };
  return {
    toolName,
    narrative,
    issues,
    changes,
    result,
    response,
    summary,
    title:
      summary.status === 'running'
        ? narrative.running
        : `${toolTitle} · ${summary.label}`,
  };
}

export function toolResultNeedsAttention(toolName: string, result: unknown) {
  const { summary } = describeTool({ toolName, args: {}, result });
  return summary.status === 'warn' || summary.status === 'error';
}

export function summarizeEvidenceToolGroup(
  parts: readonly ThreadToolPart[],
  active: boolean,
) {
  if (active) {
    const index = parts.findLastIndex(
      ({ status }) => status.type === 'running',
    );
    if (index < 0) return '正在处理业务请求…';
    const { running } = evidenceToolNarrative(
      normalizeEvidenceToolName(parts[index].toolName),
    );
    return parts.length === 1 ? running : `${running}（第 ${index + 1} 步）`;
  }
  const tools = parts.map(describeTool);
  if (tools.length === 1) return tools[0].title;
  const counts = { write: 0, read: 0, check: 0, delivery: 0 };
  let attention = 0;
  for (const [
    index,
    {
      narrative: { category },
      summary: { status },
    },
  ] of tools.entries()) {
    if (status !== 'ok') attention++;
    if (
      status === 'ok' ||
      (parts[index].status.type === 'complete' &&
        (category === 'check' || category === 'delivery'))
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
  return `${activities || '业务处理结束'}${attention ? ` · ${attention} 项需关注` : ''}`;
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
  issues: Record<string, unknown>[],
  response: Record<string, unknown> | undefined,
): Finding[] {
  if (toolName === 'run_sensors')
    return Object.entries(severityBadges).flatMap(([severity, badge]) =>
      issues.flatMap(({ issueId, message, severity: issueSeverity }, i) =>
        severity === issueSeverity && typeof message === 'string'
          ? [
              {
                key: typeof issueId === 'string' ? issueId : `${severity}-${i}`,
                message,
                badge,
              },
            ]
          : [],
      ),
    );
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
  const engineeringLens = useContext(ToolEngineeringLens);
  const {
    toolName,
    title,
    summary,
    changes,
    issues,
    result,
    response,
    narrative,
  } = describeTool(part);
  const findings = checkFindings(toolName, issues ?? [], response);
  const rationale =
    narrative.category === 'write'
      ? (part.args.rationale ?? response?.rationale)
      : undefined;
  const failed = summary.status === 'error' && findings.length === 0;
  const error = typeof result === 'string' ? result : response?.error;
  const rawToolName =
    isRecord(part.artifact) && typeof part.artifact.rawToolName === 'string'
      ? part.artifact.rawToolName
      : part.toolName;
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
      failed ||
      changes.length > 0 ||
      findings.length > 0 ? (
        <>
          {typeof rationale === 'string' && <p>{rationale}</p>}
          {failed && (
            <p>{typeof error === 'string' ? error : '这项操作未能完成。'}</p>
          )}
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
