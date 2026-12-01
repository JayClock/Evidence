import { SelectField, SelectItem } from '@evidence-poc/desktop-ui-kit';
import type { CanvasQuickMutatorActions } from '@evidence-poc/desktop-contracts/canvas';
import {
  responsibleRoleOptions,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import type { EvidenceEntityAST } from '@evidence-poc/evidence-schema';

export function ResponsibleRoleField({
  graph,
  entity,
  quick,
}: {
  graph: DomainGraph;
  entity: EvidenceEntityAST;
  quick: CanvasQuickMutatorActions;
}) {
  const roles = responsibleRoleOptions(graph, entity);
  const current = entity.responsibleRoleRef;
  return (
    <SelectField
      aria-label="签署/经办角色"
      size="xs"
      placeholder="未绑定"
      value={current ?? ''}
      disabled={!roles.length && !current}
      onValueChange={(id) =>
        quick.rebindResponsibleRole(entity.id, id || undefined)
      }
    >
      <SelectItem value="">未绑定</SelectItem>
      {current && !roles.some((role) => role.id === current) && (
        <SelectItem disabled value={current}>
          {graph.getEntity(current)?.label ?? '关联角色缺失'}
        </SelectItem>
      )}
      {roles.map((role) => (
        <SelectItem key={role.id} value={role.id}>
          {role.label}
        </SelectItem>
      ))}
    </SelectField>
  );
}
