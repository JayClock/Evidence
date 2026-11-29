import { breachFlowGaps } from '../breachFlow.js';
import {
  canonicalTimeAttributeName,
  evidenceTimeRolesOf,
  timeAttributeOf,
  type DomainModelDocument,
  type EntityAST,
  entitySignature,
  isContractContext,
  isContractEntity,
  isFulfillmentRequest,
} from '@evidence-poc/evidence-schema';

/** Both Contract Parties must each claim a main Fulfillment as right holder. */
export const pairingGaps = (model: DomainModelDocument): string[] => {
  const entities = new Map(model.entities.map((entity) => [entity.id, entity]));
  const claimants = new Map<string, Set<string>>();
  for (const request of model.entities.filter(isFulfillmentRequest)) {
    if (request.contextRef === undefined) continue;
    const roles = claimants.get(request.contextRef) ?? new Set<string>();
    if (request.responsibleRoleRef !== undefined)
      roles.add(request.responsibleRoleRef);
    claimants.set(request.contextRef, roles);
  }

  const gaps: string[] = [];
  for (const context of model.entities.filter(isContractContext)) {
    const claimed = claimants.get(context.id);
    if (claimed === undefined) continue;
    const contracts = (context.rootRefs ?? [])
      .map((ref) => entities.get(ref))
      .filter(isContractEntity);
    if (contracts.length !== 1) continue;
    for (const roleRef of contracts[0].roleRefs ?? []) {
      if (!claimed.has(roleRef))
        gaps.push(
          `${context.id}: primary Fulfillments must cover both Contract Parties; Party Role '${roleRef}' is not the right holder of any Fulfillment Request`,
        );
    }
  }
  return gaps;
};

/** Checks that only fail when the model is asked to be complete. */
export const completenessFindings = (
  model: DomainModelDocument,
): readonly { entityRef: string; message: string }[] => {
  const issues: { entityRef: string; message: string }[] = [];
  const add = (entityRef: string, detail: string) => {
    issues.push({ entityRef, message: `${entityRef}${detail}` });
  };
  const confirmations = new Set<string>();

  const byId = new Map(model.entities.map((entity) => [entity.id, entity]));

  for (const entity of model.entities) {
    if (
      entity.category === 'context' &&
      entity.kind !== 'pre_contract' &&
      !entity.rootRefs?.length
    ) {
      add(entity.id, `: ${entity.kind} Context requires a root`);
    }
    if (entity.category === 'evidence') {
      if (entity.contextRef === undefined) {
        add(entity.id, `: ${entity.kind} requires contextRef`);
      }
      if (entity.kind === 'contract') {
        if (entity.roleRefs?.length !== 2) {
          add(entity.id, ': Contract requires two distinct Party Roles');
        }
        const context =
          entity.contextRef === undefined
            ? undefined
            : byId.get(entity.contextRef);
        if (
          context?.category === 'context' &&
          !context.rootRefs?.includes(entity.id)
        ) {
          add(entity.id, ': Contract must be the root of its Context');
        }
      } else if (entity.responsibleRoleRef === undefined) {
        add(entity.id, `: ${entity.kind} requires responsibleRoleRef`);
      }
      for (const role of evidenceTimeRolesOf(entity)) {
        const name = canonicalTimeAttributeName(entity.kind, role);
        if (timeAttributeOf(entity, role)?.name !== name) {
          add(
            entity.id,
            `: ${entity.kind} requires business time role '${role}' on '${name}'`,
          );
        }
      }
    }

    for (const attribute of entity.attributes ?? []) {
      if (attribute.valueType === undefined) {
        add(entity.id, `.${attribute.name}: missing valueType`);
      }
      if (attribute.required === undefined) {
        add(entity.id, `.${attribute.name}: missing required`);
      }
    }
  }

  for (const entity of model.entities) {
    if (!isFulfillmentRequest(entity)) {
      continue;
    }

    if (
      entity.kind === 'fulfillment_request' &&
      entity.contextRef !== undefined
    ) {
      const context = byId.get(entity.contextRef);
      const root =
        context?.category === 'context' ? context.rootRefs?.[0] : undefined;
      if (
        root === undefined ||
        !model.relationships.some(
          (edge) =>
            edge.kind === 'references' &&
            edge.sourceRef === entity.id &&
            edge.targetRef === root,
        )
      )
        add(
          entity.id,
          ': Fulfillment Request requires a direct reference to its root Contract',
        );
    }
    const pair = fulfillmentResults(model, entity.id);

    if (pair.confirmations.length === 0 && pair.roles.length === 0) {
      add(
        entity.id,
        ': must be associated with at least one Fulfillment Confirmation or Evidence Role',
      );
    }

    pair.confirmations.forEach((confirmation) =>
      confirmations.add(confirmation.id),
    );
  }

  for (const entity of model.entities) {
    if (entitySignature(entity) !== 'evidence.fulfillment_confirmation') {
      continue;
    }

    if (!confirmations.has(entity.id)) {
      add(
        entity.id,
        ': must be associated with at least one Fulfillment Request through a references Relationship',
      );
    }
  }

  return issues;
};

export const completenessIssues = (
  model: DomainModelDocument,
): readonly string[] =>
  completenessFindings(model).map(({ message }) => message);

/**
 * Confirmations and proof Roles that close one request.
 *
 * A result counts as associated through a `references` relationship or through
 * the request's own completion and breach rule bindings, which is how the
 * checker decides whether a request can ever be completed.
 */
export const fulfillmentResults = (
  model: DomainModelDocument,
  requestId: string,
): { confirmations: readonly EntityAST[]; roles: readonly EntityAST[] } => {
  const entities = new Map(
    model.entities.map((entity) => [entity.id, entity] as const),
  );
  const request = entities.get(requestId);

  if (request === undefined || !('contextRef' in request)) {
    return { confirmations: [], roles: [] };
  }

  const contextId = request.contextRef;
  const confirmationIds = new Set<string>();
  const roleIds = new Set<string>();

  const consider = (ref: string | undefined): void => {
    if (ref === undefined || ref === requestId) {
      return;
    }

    const other = entities.get(ref);

    if (other === undefined || !('contextRef' in other)) {
      return;
    }
    if (other.contextRef !== contextId) {
      return;
    }

    const signature = entitySignature(other);

    if (signature === 'evidence.fulfillment_confirmation') {
      confirmationIds.add(ref);
    } else if (signature === 'role.evidence') {
      roleIds.add(ref);
    }
  };

  for (const relationship of model.relationships) {
    if (
      relationship.kind === 'references' &&
      relationship.targetRef === requestId
    ) {
      consider(relationship.sourceRef);
    }
  }

  for (const rule of model.rules) {
    if (rule.contextRef !== contextId) {
      continue;
    }
    if (rule.kind !== 'completion' && rule.kind !== 'breach') {
      continue;
    }

    const bindings = Object.values(rule.bindings);

    if (
      !bindings.some((binding) => 'ref' in binding && binding.ref === requestId)
    ) {
      continue;
    }

    bindings.forEach((binding) => {
      if ('ref' in binding) {
        consider(binding.ref);
      }
    });
  }

  const sorted = (ids: ReadonlySet<string>): EntityAST[] =>
    [...ids]
      .sort()
      .map((id) => entities.get(id))
      .filter((entity): entity is EntityAST => entity !== undefined);

  return { confirmations: sorted(confirmationIds), roles: sorted(roleIds) };
};

/**
 * What still keeps a scope from being complete once it is consistent.
 *
 * Gaps are reported, not thrown: a single identified obligation direction can be
 * saved and reviewed while the other is still unclear.
 */
export const completenessGaps = (
  model: DomainModelDocument,
  consistentErrors: readonly string[],
): string[] => {
  const consistent = new Set(consistentErrors);
  const gaps = completenessIssues(model).filter(
    (issue) => !consistent.has(issue),
  );
  const requestContexts = new Set(
    model.entities
      .filter(isFulfillmentRequest)
      .map((request) => request.contextRef),
  );

  for (const entity of model.entities) {
    if (
      entitySignature(entity) === 'context.contract' &&
      !requestContexts.has(entity.id)
    ) {
      gaps.push(
        `${entity.id}: Contract Context requires its primary Fulfillment Request before scope completion`,
      );
    }
  }

  gaps.push(...pairingGaps(model), ...breachFlowGaps(model));

  return gaps;
};
