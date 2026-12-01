import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@evidence-poc/desktop-ui-kit';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import {
  responsibleRoleOptions,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import type { EvidenceEntityAST } from '@evidence-poc/evidence-schema';

export function ResponsibleRoleMenu({
  graph,
  evidence,
  quick,
  badge,
  open,
  onOpenChange,
}: {
  graph: DomainGraph;
  evidence: EvidenceEntityAST;
  quick?: CanvasQuickMutatorActions;
  badge?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const roles = responsibleRoleOptions(graph, evidence);
  const label =
    evidence.responsibleRoleRef &&
    (graph.getEntity(evidence.responsibleRoleRef)?.label ??
      evidence.responsibleRoleRef);
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={!quick || (!roles.length && !evidence.responsibleRoleRef)}
          aria-label={`切换责任角色：${evidence.label}`}
          data-responsible-role={evidence.responsibleRoleRef}
          className={
            badge
              ? 'nodrag nopan absolute -top-2 right-1 z-1 max-w-[65%] truncate'
              : undefined
          }
        >
          {badge ? (label ?? '+ 责任角色') : '切换责任角色'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="选择责任角色">
        <DropdownMenuRadioGroup
          value={evidence.responsibleRoleRef ?? ''}
          onValueChange={(id) =>
            quick?.rebindResponsibleRole(evidence.id, id || undefined)
          }
        >
          {roles.map((role) => (
            <DropdownMenuRadioItem key={role.id} value={role.id}>
              {role.label}
            </DropdownMenuRadioItem>
          ))}
          <DropdownMenuRadioItem value="">未绑定</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
