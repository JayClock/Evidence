import { isEvidenceEntity, type DomainModelDocument } from '@evidence/schema';
import {
  createDomainGraph,
  fulfillmentRolePartners,
  responsibleRoleOptions,
} from '@evidence/model-core';
import { updateEntityMutator } from './entityMutations.js';
import { requireEntity } from './guards.js';

export function assertResponsibleRoleBinding(
  draft: DomainModelDocument,
  evidenceRef: string,
  responsibleRoleRef: string | undefined,
): void {
  const evidence = requireEntity(draft, evidenceRef);
  if (!isEvidenceEntity(evidence) || evidence.kind === 'contract')
    throw new Error('请选择可绑定责任角色的业务凭证。');
  if (responsibleRoleRef !== undefined) {
    const graph = createDomainGraph(draft);
    const options = responsibleRoleOptions(graph, evidence);
    if (!options.some((role) => role.id === responsibleRoleRef)) {
      const partner = fulfillmentRolePartners(graph, evidence).find(
        (item) => item.responsibleRoleRef === responsibleRoleRef,
      );
      if (partner) {
        const roleLabel =
          graph.getEntity(responsibleRoleRef)?.label ?? responsibleRoleRef;
        const allowedLabels = options.map(({ label }) => label).join('、');
        throw new Error(
          `履约请求与履约确认必须由不同参与方角色负责。配对端「${partner.label}」已由「${roleLabel}」负责。可选角色：${allowedLabels || '无'}。若需表达该方核对或内部留痕，请单列普通凭证。`,
        );
      }
      throw new Error('请选择凭证所属上下文中可承担责任的参与方角色。');
    }
  }
}

export function rebindResponsibleRoleMutator(
  draft: DomainModelDocument,
  {
    evidenceRef,
    responsibleRoleRef,
  }: { evidenceRef: string; responsibleRoleRef?: string },
) {
  assertResponsibleRoleBinding(draft, evidenceRef, responsibleRoleRef);
  updateEntityMutator(draft, evidenceRef, { responsibleRoleRef });
  return { createdIds: [] };
}
