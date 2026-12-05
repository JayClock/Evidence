import { jsonValuesEqual } from '@evidence-poc/evidence-cel';
import {
  isCapabilityRole,
  type CapabilityOperationAST,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { fail, requireEntity } from './guards.js';

function capabilityRole(draft: DomainModelDocument, roleRef: string) {
  const role = requireEntity(draft, roleRef);
  if (!isCapabilityRole(role))
    return fail(
      'role.capability.forbidden',
      '仅领域或第三方角色可以声明能力契约。',
    );
  return role;
}

export function defineRoleCapabilityMutator(
  draft: DomainModelDocument,
  {
    roleRef,
    operation,
  }: { roleRef: string; operation: CapabilityOperationAST },
) {
  const role = capabilityRole(draft, roleRef);
  const capabilities = (role.capabilities ??= []);
  const index = capabilities.findIndex((op) => op.name === operation.name);
  if (index < 0) capabilities.push(operation);
  else if (!jsonValuesEqual(capabilities[index], operation))
    capabilities[index] = operation;
  return { createdIds: [] };
}

export function removeRoleCapabilityMutator(
  draft: DomainModelDocument,
  {
    roleRef,
    operation,
    cascade,
  }: { roleRef: string; operation: string; cascade?: boolean },
) {
  const role = capabilityRole(draft, roleRef);
  const remaining = role.capabilities?.filter((op) => op.name !== operation);
  if (!remaining || remaining.length === role.capabilities?.length)
    return fail(
      'role.capability.notFound',
      `找不到能力操作 ${role.key}.${operation}。`,
    );
  const fields = draft.entities.flatMap((e) =>
    (e.attributes ?? []).filter(
      ({ source }) =>
        source?.kind === 'capability-output' &&
        source.roleRef === roleRef &&
        source.operation === operation,
    ),
  );
  const evidenceRefs = new Set(
    draft.entities.filter((e) => e.category === 'evidence').map((e) => e.id),
  );
  const edges = remaining.length
    ? []
    : draft.relationships.filter(
        (e) =>
          e.kind === 'references' &&
          e.targetRef === roleRef &&
          evidenceRefs.has(e.sourceRef),
      );
  if (!cascade && (fields.length || edges.length))
    return fail(
      'role.capability.referenced',
      `能力操作 ${role.key}.${operation} 仍被引用。`,
      [...fields.map((f) => f.name), ...edges.map((e) => e.id)],
    );
  for (const field of fields) delete field.source;
  if (edges.length)
    draft.relationships = draft.relationships.filter(
      (edge) => !edges.includes(edge),
    );
  if (remaining.length) role.capabilities = remaining;
  else delete role.capabilities;
  return { createdIds: [] };
}
