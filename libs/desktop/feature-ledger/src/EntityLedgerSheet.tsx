import { useId, type ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  toast,
} from '@evidence/desktop-ui-kit';
import type {
  DiagnosticIndex,
  DomainGraph,
  FlowScenarioTrace,
} from '@evidence/model-core';
import { DomainLedgerTable } from './DomainLedgerTable';
import { downloadLedgerCsv } from './domainLedgerCsv';
import type { LedgerRoute } from './entityLedgerProjection';
import { useEntityLedger } from './useEntityLedger';

interface EntityLedgerSheetProps {
  open: boolean;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  graph: DomainGraph;
  diagnostics: DiagnosticIndex | null;
  projectName: string;
  routes?: readonly LedgerRoute[];
  flows?: readonly FlowScenarioTrace[];
  initiallyTechnical?: boolean;
  renderStoryAction?: (entityId: string) => ReactNode;
  selectedNodeId: string | null;
  returnRowId?: string;
  onRevealOnGraph: (id: string) => void;
}

export function EntityLedgerSheet({
  open,
  onClose,
  onCloseAutoFocus,
  graph,
  diagnostics,
  projectName,
  routes,
  flows,
  initiallyTechnical,
  renderStoryAction,
  selectedNodeId,
  returnRowId,
  onRevealOnGraph,
}: EntityLedgerSheetProps) {
  const entityLedger = useEntityLedger(
    graph,
    diagnostics,
    open,
    routes,
    flows,
    initiallyTechnical,
  );
  const exportDescriptionId = useId();
  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        data-workbench-ledger=""
        className="flex h-[min(80vh,720px)] max-w-[min(94vw,var(--spacing-ledger-dialog-max-width))] flex-col"
        onOpenAutoFocus={(event) => {
          const content = event.target;
          if (!(content instanceof HTMLElement)) return;
          const search = content.querySelector<HTMLInputElement>(
            'input[type="search"]',
          );
          if (!search) return;
          event.preventDefault();
          if (!returnRowId || !content.contains(document.activeElement))
            search.focus();
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="border-b border-border px-4 py-2.5 pr-12">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="text-sm">实体总台账</DialogTitle>
            <Button
              aria-describedby={exportDescriptionId}
              size="xs"
              variant="outline"
              disabled={!entityLedger.rows.length}
              onClick={() => {
                try {
                  downloadLedgerCsv(projectName, entityLedger.rows);
                } catch {
                  toast.error('无法导出总台账 CSV');
                }
              }}
            >
              导出 CSV
            </Button>
          </div>
          <p id={exportDescriptionId} className="text-xs text-muted-foreground">
            {entityLedger.rows.length
              ? `${entityLedger.rows.length} 行 · CSV 包含全部 10 列（含技术列）`
              : '当前无可导出的行。'}
          </p>
          <DialogDescription className="sr-only">
            查看实体、诊断和对应接口
          </DialogDescription>
        </div>
        <div className="min-h-0 flex-1">
          <DomainLedgerTable
            ledger={entityLedger}
            selectedNodeId={selectedNodeId}
            returnRowId={returnRowId}
            onRevealOnGraph={onRevealOnGraph}
            renderStoryAction={renderStoryAction}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
