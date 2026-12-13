import type { SensorIssue } from '@evidence/model-core';
import {
  Button,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@evidence/desktop-ui-kit';
export type HealthFinding = {
  id: string;
  label: string;
  blocking: boolean;
  entityId?: string;
  story?: {
    flowId: string;
    sequence: number;
    stepId: string;
    ownerId?: string;
  };
  ruleId?: string;
  routeIds?: readonly string[];
  repair?: 'example' | 'rule' | 'retry' | 'inquiry' | 'simulate';
  sensor?: SensorIssue;
  prompt?: string;
};

const repairLabels = {
  example: '让 AI 补全示例单据',
  rule: '让 AI 修复规则',
  retry: '重新校验',
  inquiry: '让 AI 协助澄清',
  simulate: '在画布中推演',
} as const;

export type HealthAction = 'locate' | 'restore' | 'repair';

export function ModelHealthDrawer({
  open,
  onOpenChange,
  findings,
  busy,
  checking,
  onOpenLedger,
  onCheck,
  onAction,
  canLocate,
  canRestore,
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  findings: readonly HealthFinding[];
  busy: boolean;
  checking: boolean;
  onOpenLedger: () => void;
  onCheck: () => void;
  onAction: (kind: HealthAction, finding: HealthFinding) => void;
  canLocate: (finding: HealthFinding) => boolean;
  canRestore: boolean;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="top-11 h-auto w-[min(94vw,480px)] max-w-none"
        overlayClassName="top-11"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <SheetHeader>
          <SheetTitle>模型检查</SheetTitle>
          <SheetDescription className="sr-only">
            查看交付阻断与模型体检建议
          </SheetDescription>
          <div className="flex flex-wrap gap-2">
            <Button
              size="xs"
              variant="outline"
              onClick={onCheck}
              disabled={checking}
            >
              重新检查
            </Button>
            <Button size="xs" variant="outline" onClick={onOpenLedger}>
              打开总台账
            </Button>
          </div>
        </SheetHeader>
        <SheetBody>
          {[true, false].map((blocking) => {
            const items = findings.filter(
              (finding) => finding.blocking === blocking,
            );
            const title = blocking ? '阻断交付' : '建议完善';
            return (
              <section
                key={title}
                aria-label={title}
                className="mb-5 space-y-2"
              >
                <h3 className="text-sm font-semibold">
                  {title}{' '}
                  <span className="ml-1 tabular-nums text-muted-foreground">
                    {items.length}
                  </span>
                </h3>
                {items.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {blocking && checking ? '正在检查…' : '暂无'}
                  </p>
                ) : (
                  <ul className="divide-y rounded-lg border border-border">
                    {items.map((item) => (
                      <li key={item.id} className="space-y-2 p-3 text-sm">
                        <p className="break-words">{item.label}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {canLocate(item) && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => onAction('locate', item)}
                            >
                              {item.story
                                ? `定位第 ${item.story.sequence} 步`
                                : '在工程视角定位'}
                            </Button>
                          )}
                          {item.routeIds?.length ? (
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={!canRestore}
                              onClick={() => onAction('restore', item)}
                            >
                              恢复必要上游路由
                            </Button>
                          ) : null}
                          {item.repair && (
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={
                                item.repair === 'retry'
                                  ? checking
                                  : item.repair === 'simulate'
                                    ? false
                                    : busy
                              }
                              onClick={() => onAction('repair', item)}
                            >
                              {repairLabels[item.repair]}
                            </Button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
