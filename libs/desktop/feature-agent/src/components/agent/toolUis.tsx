import {
  makeAssistantToolUI,
  type ToolCallMessagePartProps,
} from '@evidence-poc/desktop-ui-chat';
import { Badge } from '@evidence-poc/desktop-ui-kit';
import {
  MODEL_OPERATORS,
  RAW_PATCH_OPERATOR,
  modelOperatorLabel,
} from '@evidence-poc/evidence-model-core';
import { useMemo, type ReactNode } from 'react';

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

function ToolCard({
  title,
  status,
  children,
}: {
  title: string;
  status: string;
  children?: ReactNode;
}) {
  return (
    <details className="my-1 rounded-lg border border-border bg-background px-3 py-2 text-xs">
      <summary className="cursor-pointer font-medium">
        {title} · {status}
      </summary>
      {children && <div className="mt-2 flex flex-col gap-1.5">{children}</div>}
    </details>
  );
}

type ToolProps = ToolCallMessagePartProps<Record<string, unknown>, unknown>;
function pendingOrFailed({ status, isError, result }: ToolProps) {
  if (status.type === 'incomplete' && status.reason === 'cancelled')
    return '已取消';
  if (isError || status.type === 'incomplete') return '失败';
  return result === undefined ? '运行中' : undefined;
}

const severityLabels = { block: '阻塞', warn: '警告', info: '提示' } as const;
function SensorCard(props: ToolProps) {
  const report = useMemo(() => readToolResult(props.result), [props.result]);
  const issues =
    isRecord(report) && Array.isArray(report.issues)
      ? report.issues.filter(isRecord)
      : undefined;
  const problemCount = issues?.filter(
    ({ severity }) => severity === 'block' || severity === 'warn',
  ).length;
  const status =
    pendingOrFailed(props) ??
    (problemCount === undefined
      ? '结果不可用'
      : problemCount
        ? `${problemCount} 项问题`
        : '通过');
  return (
    <ToolCard title="传感器体检" status={status}>
      {typeof report === 'string' && props.isError && <p>{report}</p>}
      {issues &&
        Object.entries(severityLabels).map(([severity, label]) => {
          const findings = issues.filter(
            (issue) =>
              issue.severity === severity && typeof issue.message === 'string',
          );
          return (
            findings.length > 0 && (
              <section key={severity}>
                <h4 className="font-medium">
                  {label} · {findings.length}
                </h4>
                <ul className="list-disc ps-4">
                  {findings.map(({ issueId, message }, i) => (
                    <li key={typeof issueId === 'string' ? issueId : i}>
                      {String(message)}
                    </li>
                  ))}
                </ul>
              </section>
            )
          );
        })}
      {issues?.length === 0 && <p>未发现问题。</p>}
    </ToolCard>
  );
}

const changeLabels = {
  added: '新增',
  modified: '修改',
  removed: '删除',
} as const;
function MutationCard(props: ToolProps) {
  const result = useMemo(() => readToolResult(props.result), [props.result]);
  const response = isRecord(result) ? result : undefined;
  const status =
    pendingOrFailed(props) ??
    (response?.success === false
      ? '失败'
      : response?.undoable === false
        ? '无变更'
        : '已完成');
  const changes = Array.isArray(response?.changes)
    ? response.changes.filter(isRecord)
    : undefined;
  const rationale = props.args.rationale;
  const error = typeof result === 'string' ? result : response?.error;
  return (
    <ToolCard
      title={modelOperatorLabel(
        props.toolName as Parameters<typeof modelOperatorLabel>[0],
      )}
      status={status}
    >
      {typeof rationale === 'string' && <p>{rationale}</p>}
      {status === '失败' && typeof error === 'string' && <p>{error}</p>}
      {changes && (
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
    </ToolCard>
  );
}

const RunSensorsToolUI = makeAssistantToolUI({
  toolName: 'run_sensors',
  display: 'standalone',
  render: SensorCard,
});
const mutationTools = [
  RAW_PATCH_OPERATOR,
  ...Object.values(MODEL_OPERATORS).map(({ name }) => name),
].map((toolName) => ({
  toolName,
  ToolUI: makeAssistantToolUI({
    toolName,
    display: 'standalone',
    render: MutationCard,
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
