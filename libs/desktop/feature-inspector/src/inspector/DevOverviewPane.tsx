import { useMemo } from 'react';
import { Badge, Button, Card } from '@evidence-poc/desktop-ui-kit';
import { buildKeyDataLedger } from '@evidence-poc/evidence-model-core';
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

export function DevOverviewPane({
  graph,
  routes,
  exposedCouplingCount = 0,
  gateReport,
  onOpenDelivery,
}: Pick<
  RightInspectorProps,
  'graph' | 'routes' | 'exposedCouplingCount' | 'gateReport' | 'onOpenDelivery'
>) {
  const ledger = useMemo(
    () => buildKeyDataLedger(graph.document),
    [graph.document],
  );
  const status = gateReport && gateStatus(gateReport, exposedCouplingCount);
  return (
    <>
      <div className={paneClass}>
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
      <footer className={footerClass}>
        <Button
          className="w-full"
          variant="outline"
          size="sm"
          disabled={!onOpenDelivery}
          onClick={onOpenDelivery}
        >
          打开工程交付中心
        </Button>
      </footer>
    </>
  );
}
