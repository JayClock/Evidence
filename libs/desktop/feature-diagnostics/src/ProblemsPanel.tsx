import { useMemo, useState } from 'react';
import { ChevronDown, Crosshair, RefreshCw, X, Zap } from 'lucide-react';

import type {
  SensorIssue,
  SensorReport,
} from '@evidence-poc/evidence-agent-sensors/browser';
import {
  Badge,
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
  ScrollArea,
  ToggleGroup,
  ToggleGroupItem,
  Button,
  cn,
} from '@evidence-poc/desktop-ui-kit';

import { filterIssues, type SensorSeverity } from './problemFilters';

export interface ProblemsPanelProps {
  report: SensorReport | null;
  reportStale: boolean;
  reportLoading: boolean;
  reportError: string | null;
  activeIssueId: string | null;
  docked?: boolean;
  canFocusIssue: (issue: SensorIssue) => boolean;
  onFocusIssue: (issue: SensorIssue) => void;
  onResolveNegativeCoverage?: ((issue: SensorIssue) => void) | undefined;
  onRerun: () => void;
  onClose: () => void;
}

const SEVERITIES = ['block', 'warn', 'info'] as const;
const LEVELS = ['all', ...SEVERITIES] as const;
const LABELS = {
  all: '全部',
  block: '阻断',
  warn: '警告',
  info: '信息',
} as const;
const tones = { block: 'destructive', warn: 'warning', info: 'info' } as const;

export const ProblemsPanel = ({
  report,
  reportStale,
  reportLoading,
  reportError,
  activeIssueId,
  docked = false,
  canFocusIssue,
  onFocusIssue,
  onResolveNegativeCoverage,
  onRerun,
  onClose,
}: ProblemsPanelProps) => {
  const [severity, setSeverity] = useState<SensorSeverity | 'all'>('all');
  const issues = useMemo(
    () => filterIssues(report?.issues ?? [], severity),
    [report, severity],
  );
  const counts = {
    all: report?.issues.length ?? 0,
    block: report?.blockCount ?? 0,
    warn: report?.warnCount ?? 0,
    info: report?.infoCount ?? 0,
  };
  const status = reportLoading
    ? '正在检查…'
    : reportError !== null
      ? null
      : report === null
        ? '尚未检查'
        : reportStale
          ? '结果已过期'
          : issues.length !== 0
            ? null
            : severity === 'all'
              ? '本轮没有发现项。机器检查不等于业务批准。'
              : `没有${LABELS[severity]}级别的问题。`;

  return (
    <section
      aria-label="模型检查结果"
      data-region="problems-panel"
      data-evidence-capture-hide=""
      data-workbench-chrome=""
      className={cn(
        'absolute z-30 flex h-[200px] max-h-[55%] min-w-0 flex-col overflow-hidden border-border bg-surface shadow-overlay',
        docked
          ? 'inset-x-0 bottom-0 border-t'
          : 'inset-x-5 bottom-4 rounded-lg border',
      )}
    >
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-border bg-muted px-3 py-1.5">
        <h2 className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-foreground">
          <Zap aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
          模型合规检查{report === null ? '' : `（${counts.all} 项发现）`}
        </h2>
        <div className="flex shrink-0 items-center gap-1 [&_svg]:size-3.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onRerun}
            disabled={reportLoading}
            title="重新扫描（Cmd/Ctrl+Shift+R）"
          >
            <RefreshCw aria-hidden="true" />
            重新扫描
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="收合问题面板"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      </header>
      {report === null ? null : (
        <ToggleGroup
          type="single"
          aria-label="问题等级"
          value={severity}
          onValueChange={(value) => {
            if (value) setSeverity(value as typeof severity);
          }}
          className="m-1 mx-3"
        >
          {LEVELS.map((level) => (
            <ToggleGroupItem key={level} value={level}>
              {LABELS[level]} {counts[level]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <ScrollArea className="flex-1">
        {reportError === null ? null : (
          <p role="alert" className="px-3 py-2 text-[11px] text-destructive">
            {reportError}
          </p>
        )}
        {status === null ? null : (
          <p
            role="status"
            className={cn(
              'px-3 py-2 text-[11px]',
              reportStale && report !== null
                ? 'text-warning'
                : 'text-muted-foreground',
            )}
          >
            {status}
          </p>
        )}
        {SEVERITIES.map((level) => {
          const entries = issues.filter((issue) => issue.severity === level);
          if (!entries.length) return null;
          // A new navigation target reveals its group. The user can still fold it afterwards.
          const active = entries.find(
            (issue) => issue.issueId === activeIssueId,
          );
          return (
            <Collapsible key={`${level}:${active?.issueId ?? ''}`} defaultOpen>
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  className="group w-full justify-start px-3"
                >
                  <ChevronDown
                    aria-hidden="true"
                    className="size-3 group-data-[state=closed]:-rotate-90"
                  />
                  {LABELS[level]}（{entries.length}）
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent asChild>
                <ul className="divide-y divide-muted">
                  {entries.map((issue) => {
                    const coverage = issue.source === 'audit_negative_coverage';
                    return (
                      <li
                        key={issue.issueId}
                        data-issue-id={issue.issueId}
                        data-active={
                          issue.issueId === activeIssueId ? 'true' : 'false'
                        }
                        className={cn(
                          'flex items-start gap-2 px-3 py-2 text-[11px]',
                          issue.issueId === activeIssueId && 'bg-accent',
                        )}
                      >
                        <Badge variant={tones[issue.severity]}>
                          {LABELS[issue.severity]}
                        </Badge>
                        <div className="min-w-0 flex-1 wrap-anywhere">
                          {issue.title ? (
                            <p className="font-semibold">{issue.title}</p>
                          ) : null}
                          <p className="text-secondary-foreground">
                            {issue.message}
                          </p>
                          {coverage ? null : (
                            <p className="mt-0.5 text-[10px] text-muted-foreground">
                              {issue.code}
                              {issue.targetNodeId
                                ? ` · ${issue.targetNodeId}`
                                : ''}
                              {issue.suggestion ? ` · ${issue.suggestion}` : ''}
                            </p>
                          )}
                        </div>
                        {coverage && issue.suggestion ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            disabled={reportStale || !onResolveNegativeCoverage}
                            onClick={() => onResolveNegativeCoverage?.(issue)}
                          >
                            {issue.suggestion}
                          </Button>
                        ) : canFocusIssue(issue) ? (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            className="[&_svg]:size-3"
                            aria-label={`定位到 ${issue.message}`}
                            onClick={() => onFocusIssue(issue)}
                          >
                            <Crosshair aria-hidden="true" />
                            定位
                          </Button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </ScrollArea>
    </section>
  );
};
