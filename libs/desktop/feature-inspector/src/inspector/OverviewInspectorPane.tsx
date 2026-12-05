import { useMemo } from 'react';
import { Badge, Button, Card } from '@evidence-poc/desktop-ui-kit';
import { isContractContext } from '@evidence-poc/evidence-schema';
import {
  inspectModelHealth,
  isBusinessStory,
  relationshipCapabilities,
  buildKeyDataLedger,
} from '@evidence-poc/evidence-model-core';
import type { RightInspectorProps } from '../RightInspector';
import { footerClass, InspectorCard, paneClass } from './InspectorCard';

function gateStatus(
  report: NonNullable<RightInspectorProps['gateReport']>,
  exposed: number,
) {
  if (report.blockCount || report.breakingChangeCount) return 'BLOCK';
  if (!report.isStageGateReady || report.warnCount || exposed) return 'WARN';
  return 'PASS';
}

export function OverviewInspectorPane({
  graph,
  delivery,
  onPlayStory,
  gateReport,
  onOpenDelivery,
}: Pick<
  RightInspectorProps,
  'graph' | 'delivery' | 'onPlayStory' | 'gateReport' | 'onOpenDelivery'
>) {
  const routes = delivery?.preview?.candidateRoutes;
  const { issues } = useMemo(() => inspectModelHealth(graph), [graph]);
  const contexts = graph.entities().filter(isContractContext);
  const stories = graph.document.stories.filter(isBusinessStory);
  const exposedCouplingCount = useMemo(
    () =>
      graph
        .relationships()
        .filter(
          (edge) =>
            !edge.terminalRemedyKind &&
            relationshipCapabilities(graph, edge).canRoleify,
        ).length,
    [graph],
  );
  const ledger = useMemo(
    () => buildKeyDataLedger(graph.document),
    [graph.document],
  );
  const status = gateReport && gateStatus(gateReport, exposedCouplingCount);
  return (
    <>
      <div className={paneClass}>
        <InspectorCard
          title={`合同上下文（${contexts.length}）`}
          className="bg-background"
        >
          {contexts.length === 0 && <p>尚未建立合同上下文</p>}
          <ul className="list-disc pl-4">
            {contexts.map((context) => {
              const roles = graph
                .rootContractOf(context.id)
                ?.roleRefs?.flatMap((id) => graph.getEntity(id)?.label ?? []);
              return (
                <li key={context.id}>
                  {context.label}
                  {roles?.length ? ` · ${roles.join(' / ')}` : ''}
                </li>
              );
            })}
          </ul>
        </InspectorCard>
        <InspectorCard title="核心业务故事">
          {stories.length === 0 && <p>尚未记录业务故事</p>}
          <ul className="flex flex-col gap-1">
            {stories.map((story) => (
              <li key={story.id}>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-auto w-full justify-between bg-background py-1.5 text-left whitespace-normal"
                  disabled={!onPlayStory}
                  onClick={() => onPlayStory?.(story.id)}
                >
                  <span>
                    <span aria-hidden="true">
                      {story.kind === 'primary' ? '▶' : '⑂'}{' '}
                    </span>
                    {story.title}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {story.kind === 'primary'
                      ? `${story.steps.length} 步`
                      : '分支'}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </InspectorCard>
        <InspectorCard
          title={`待业务澄清事项（${issues.length}）`}
          className={
            issues.length
              ? 'border-warning-border bg-warning-subtle'
              : 'border-success-border bg-success-subtle'
          }
        >
          {issues.length ? (
            <ul className="flex list-disc flex-col gap-1 pl-4">
              {issues.map((issue) => (
                <li key={issue.id}>
                  {issue.message} {issue.question}
                </li>
              ))}
            </ul>
          ) : (
            <p>当前没有待澄清事项</p>
          )}
        </InspectorCard>
        <dl aria-label="工程指标" className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['核心要素', ledger.entries.length],
              ['服务端派生', ledger.derived.length],
              ['未隔离直连', exposedCouplingCount],
            ] as const
          ).map(([label, count]) => (
            <Card
              key={label}
              className="flex flex-col-reverse items-center gap-1 bg-background py-2.5"
            >
              <dt className="text-[10px] text-muted-foreground">{label}</dt>
              <dd
                className={
                  label === '未隔离直连' && count
                    ? 'text-lg font-semibold text-warning'
                    : 'text-lg font-semibold'
                }
              >
                {count}
              </dd>
            </Card>
          ))}
        </dl>
        <InspectorCard title="API 阶段门禁">
          {status && gateReport ? (
            <p>
              <Badge
                variant={
                  status === 'PASS'
                    ? 'success'
                    : status === 'WARN'
                      ? 'warning'
                      : 'destructive'
                }
              >
                {status}
              </Badge>{' '}
              · {gateReport.isStageGateReady ? '可交付' : '待完善'} · 阻断{' '}
              {gateReport.blockCount} · 警告 {gateReport.warnCount}
            </p>
          ) : (
            <p>等待门禁检查结果</p>
          )}
          {exposedCouplingCount > 0 && (
            <p className="text-warning">
              {exposedCouplingCount} 处跨合同直连待隔离
            </p>
          )}
          <code className="text-[10px] text-muted-foreground">
            exported: {routes?.filter((route) => route.selected).length ?? '—'}{' '}
            / {routes?.length ?? '—'} endpoints · oasdiff:{' '}
            {gateReport?.breakingChangeCount ?? '—'} breaking
          </code>
        </InspectorCard>
      </div>
      <div className={footerClass}>
        <Button
          className="w-full"
          variant="outline"
          size="sm"
          disabled={!onOpenDelivery}
          onClick={onOpenDelivery}
        >
          打开工程交付中心
        </Button>
      </div>
    </>
  );
}
