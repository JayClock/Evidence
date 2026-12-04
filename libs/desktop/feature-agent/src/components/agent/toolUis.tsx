import {
  makeAssistantToolUI,
  ToolCardShell,
  type ToolCardStatus,
  type ToolCallMessagePartProps,
} from '@evidence-poc/desktop-ui-chat';
import { Badge } from '@evidence-poc/desktop-ui-kit';
import {
  MODEL_WRITE_OPERATOR_NAMES,
  modelOperatorLabel,
} from '@evidence-poc/evidence-model-core';
import { useMemo } from 'react';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** ACP agents return structured output, MCP text blocks or the JSON text from Pi. */
function readToolResult(result: unknown): unknown {
  if (isRecord(result) && Array.isArray(result.content))
    result = result.content;
  if (Array.isArray(result)) {
    result = result
      .map((part: unknown) =>
        typeof part === 'string'
          ? part
          : isRecord(part) && part.type === 'text'
            ? part.text
            : '',
      )
      .join('\n');
  }
  if (typeof result !== 'string') return result;
  try {
    return JSON.parse(result);
  } catch {
    return result;
  }
}

type ToolProps = ToolCallMessagePartProps<Record<string, unknown>, unknown>;
type Summary = { status: ToolCardStatus; label: string };

function executionSummary({ status, isError }: ToolProps): Summary | undefined {
  if (status.type === 'incomplete' && status.reason === 'cancelled')
    return { status: 'cancelled', label: '已取消' };
  if (isError || status.type === 'incomplete')
    return { status: 'error', label: '失败' };
  if (status.type === 'running') return { status: 'running', label: '运行中…' };
  if (status.type === 'requires-action')
    return { status: 'warn', label: '等待处理' };
  return undefined;
}

const severityBadges = {
  block: { label: '阻塞', variant: 'destructive' },
  warn: { label: '警告', variant: 'warning' },
  info: { label: '提示', variant: 'info' },
} as const;

function sensorFindings(report: unknown) {
  if (!isRecord(report) || !Array.isArray(report.issues)) return;
  return report.issues.filter(isRecord);
}

function sensorSummary(issues: ReturnType<typeof sensorFindings>): Summary {
  if (!issues) return { status: 'warn', label: '结果不可用' };
  const blocks = issues.filter(({ severity }) => severity === 'block').length;
  if (blocks) return { status: 'error', label: `${blocks} 项阻塞` };
  if (issues.length)
    return { status: 'warn', label: `0 错误 · ${issues.length} 提醒` };
  return { status: 'ok', label: '通过' };
}

const writeTools = new Set<string>(MODEL_WRITE_OPERATOR_NAMES);
export function toolResultNeedsAttention(toolName: string, result: unknown) {
  if (toolName === 'run_sensors')
    return (
      sensorSummary(sensorFindings(readToolResult(result))).status !== 'ok'
    );
  if (!writeTools.has(toolName)) return false;
  const response = readToolResult(result);
  return isRecord(response) && response.success === false;
}

function SensorCard(props: ToolProps) {
  const report = useMemo(() => readToolResult(props.result), [props.result]);
  const issues = sensorFindings(report);
  const summary = executionSummary(props) ?? sensorSummary(issues);
  const error =
    typeof report === 'string'
      ? report
      : isRecord(report)
        ? report.error
        : undefined;
  return (
    <ToolCardShell
      toolName={props.toolName}
      title={`传感器体检 · ${summary.label}`}
      status={summary.status}
    >
      {issues?.length ? (
        <ul className="space-y-1">
          {Object.entries(severityBadges).flatMap(([severity, badge]) =>
            issues
              .filter(
                (issue) =>
                  issue.severity === severity &&
                  typeof issue.message === 'string',
              )
              .map(({ issueId, message }, i) => (
                <li
                  className="flex items-start gap-1.5"
                  key={
                    typeof issueId === 'string' ? issueId : `${severity}-${i}`
                  }
                >
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                  <span className="min-w-0 wrap-anywhere">
                    {String(message)}
                  </span>
                </li>
              )),
          )}
        </ul>
      ) : summary.status === 'ok' ? (
        <p>未发现问题。</p>
      ) : typeof error === 'string' ? (
        <p>{error}</p>
      ) : null}
    </ToolCardShell>
  );
}

const changeLabels = {
  added: '新增',
  modified: '修改',
  removed: '删除',
} as const;
function MutationCard({ title, ...props }: ToolProps & { title: string }) {
  const result = useMemo(() => readToolResult(props.result), [props.result]);
  const response = isRecord(result) ? result : undefined;
  // Older tool results identify newly created entities by their business key.
  const changes = Array.isArray(response?.changes)
    ? response.changes.filter(isRecord)
    : Array.isArray(response?.createdEntities)
      ? response.createdEntities
          .filter(isRecord)
          .map(({ id, key }) => ({
            id,
            label: key,
            kind: 'entity',
            change: 'added',
          }))
      : [];
  const counts = Object.entries(changeLabels).flatMap(([change, label]) => {
    const count = changes.filter((item) => item.change === change).length;
    return count ? [`${label} ${count}`] : [];
  });
  const summary: Summary =
    executionSummary(props) ??
    (response?.success === false
      ? { status: 'error', label: '失败' }
      : {
          status: 'ok',
          label:
            counts.join(' · ') ||
            (response?.undoable === false ? '无变更' : '已完成'),
        });
  const rationale = props.args.rationale;
  const error =
    summary.status === 'error' &&
    (typeof result === 'string' ? result : response?.error);
  return (
    <ToolCardShell
      toolName={props.toolName}
      title={`${title} · ${summary.label}`}
      status={summary.status}
    >
      {(typeof rationale === 'string' ||
        typeof error === 'string' ||
        changes.length > 0) && (
        <>
          {typeof rationale === 'string' && <p>{rationale}</p>}
          {typeof error === 'string' && <p>{error}</p>}
          {changes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {changes.map(({ id, kind, label, change }) => {
                if (
                  typeof label !== 'string' ||
                  (change !== 'added' &&
                    change !== 'modified' &&
                    change !== 'removed')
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
                    {kind === 'relationship' ? '关系' : '对象'} · {label}
                  </Badge>
                );
              })}
            </div>
          )}
        </>
      )}
    </ToolCardShell>
  );
}

const RunSensorsToolUI = makeAssistantToolUI({
  toolName: 'run_sensors',
  render: SensorCard,
});
const mutationTools = MODEL_WRITE_OPERATOR_NAMES.map((toolName) => ({
  toolName,
  ToolUI: makeAssistantToolUI({
    toolName,
    render: (props: ToolProps) => (
      <MutationCard {...props} title={modelOperatorLabel(toolName)} />
    ),
  }),
}));

export function EvidenceToolUis() {
  return (
    <>
      <RunSensorsToolUI />
      {mutationTools.map(({ toolName, ToolUI }) => (
        <ToolUI key={toolName} />
      ))}
    </>
  );
}
