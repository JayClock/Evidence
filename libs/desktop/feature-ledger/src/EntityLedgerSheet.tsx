import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  toast,
} from '@evidence/desktop-ui-kit';
import type { DiagnosticIndex, DomainGraph } from '@evidence/model-core';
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
  selectedNodeId: string | null;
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
  selectedNodeId,
  onRevealOnGraph,
}: EntityLedgerSheetProps) {
  const entityLedger = useEntityLedger(graph, diagnostics, open, routes);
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
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <div className="border-b border-border px-4 pt-3.5 pb-2 pr-12">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle>实体总台账</DialogTitle>
            <Button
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
          <DialogDescription className="sr-only">
            查看实体、诊断和对应接口
          </DialogDescription>
        </div>
        <div className="min-h-0 flex-1">
          <DomainLedgerTable
            ledger={entityLedger}
            selectedNodeId={selectedNodeId}
            onRevealOnGraph={onRevealOnGraph}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
