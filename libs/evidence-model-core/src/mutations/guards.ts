import {
  type AttributeAST,
  type ContextEntityAST,
  type DomainModelDocument,
  type EntityAST,
  type EvidenceEntityAST,
  isAllowedParentContext,
  isAllowedRoleContext,
  isAttributeName,
  isContextEntity,
  isContractEntity,
  isDomainId,
  isEvidenceEntity,
  isPartyRole,
  type RoleEntityAST,
} from '@evidence-poc/evidence-schema';

import { MutationErrorCode, ModelMutationError } from './errors.js';

export function fail(
  code: MutationErrorCode,
  message: string,
  details: readonly string[] = [],
): never {
  throw new ModelMutationError(code, message, details);
}

export const assertId = (id: string): void => {
  if (!isDomainId(id)) {
    fail('id.invalid', `'${id}' does not match the FM identifier grammar.`);
  }
};

export const assertAttributeName = (name: string): void => {
  if (!isAttributeName(name)) {
    fail('attribute.notFound', `'${name}' must use lower snake_case.`);
  }
};

export const modelIds = (document: DomainModelDocument): Set<string> =>
  new Set(
    [
      document.entities,
      document.relationships,
      document.rules,
      document.stories,
    ].flatMap((items) => items.map(({ id }) => id)),
  );

export const assertUniqueId = (
  document: DomainModelDocument,
  id: string,
): void => {
  const taken =
    document.entities.some((entity) => entity.id === id) ||
    document.relationships.some((relationship) => relationship.id === id) ||
    document.rules.some((rule) => rule.id === id) ||
    document.stories.some((story) => story.id === id);

  if (taken) {
    fail('id.duplicate', `id '${id}' is already used by another model source.`);
  }
};

export const requireEntity = (
  document: DomainModelDocument,
  entityId: string,
): EntityAST => {
  const entity = document.entities.find((item) => item.id === entityId);

  return entity ?? fail('entity.notFound', `unknown entity '${entityId}'.`);
};

export const requireContext = (
  document: DomainModelDocument,
  contextId: string,
): ContextEntityAST => {
  const context = requireEntity(document, contextId);

  return isContextEntity(context)
    ? context
    : fail('context.notFound', `'${contextId}' is not a Context.`);
};

export const requireContractContext = (
  document: DomainModelDocument,
  contextId: string,
): ContextEntityAST => {
  const context = requireContext(document, contextId);

  return context.kind === 'contract'
    ? context
    : fail('context.notContract', `'${contextId}' is not a Contract Context.`);
};

/** Enforces the root Contract of a Contract Context, the responsibility anchor. */
export const requireRootContract = (
  document: DomainModelDocument,
  contextId: string,
): EvidenceEntityAST => {
  const context = requireContractContext(document, contextId);
  const contracts = (context.rootRefs ?? [])
    .map((ref) => document.entities.find((entity) => entity.id === ref))
    .filter(isContractEntity);

  if (contracts.length !== 1) {
    fail(
      'context.rootMissing',
      `Contract Context '${contextId}' requires exactly one root Contract.`,
    );
  }

  return contracts[0];
};

export const requirePartyRole = (
  document: DomainModelDocument,
  roleId: string,
): RoleEntityAST => {
  const role = requireEntity(document, roleId);

  return isPartyRole(role)
    ? role
    : fail('role.notParty', `'${roleId}' must be a Party Role.`);
};

/** The responsible role of an evidence moment must be bound by the root Contract. */
export const requireRoleBoundByContract = (
  document: DomainModelDocument,
  contextId: string,
  roleId: string,
): void => {
  const contract = requireRootContract(document, contextId);
  const boundRoles = contract.roleRefs ?? [];

  if (!boundRoles.includes(roleId)) {
    fail(
      'role.notBound',
      `Role '${roleId}' is not bound by Contract '${contract.id}'.`,
      boundRoles,
    );
  }

  const role = requirePartyRole(document, roleId);

  if (role.contextRef !== contextId) {
    fail(
      'role.notBound',
      `Role '${roleId}' must belong to Contract Context '${contextId}'.`,
    );
  }
};

export const requireAttribute = (
  entity: EntityAST,
  attributeName: string,
): AttributeAST => {
  const attribute = entity.attributes?.find(
    (candidate) => candidate.name === attributeName,
  );

  return (
    attribute ??
    fail(
      'attribute.notFound',
      `entity '${entity.id}' has no attribute '${attributeName}'.`,
    )
  );
};

const CONTEXT_KIND_BY_EVIDENCE: Record<string, string> = {
  rfp: 'pre_contract',
  proposal: 'pre_contract',
  contract: 'contract',
  fulfillment_request: 'contract',
  fulfillment_confirmation: 'contract',
};

/** Category-specific guards that keep an inserted object well formed. */
export const assertEntityInsertable = (
  document: DomainModelDocument,
  entity: EntityAST,
): void => {
  assertId(entity.id);
  assertUniqueId(document, entity.id);
  assertEntityPlacement(document, entity);
};

export const assertEntityPlacement = (
  document: DomainModelDocument,
  entity: EntityAST,
): void => {
  switch (entity.category) {
    case 'context':
      if (entity.parentContextRef !== undefined) {
        const parent = requireEntity(document, entity.parentContextRef);
        if (!isAllowedParentContext(entity, parent))
          fail(
            'entity.parentContextRef.kind',
            'Only a Pre-contract Context may declare a Contract Context as its parent.',
          );
      }

      return;

    case 'participant':
      if (entity.contextRef === undefined) {
        if (entity.kind === 'thing' || entity.lifecycle !== undefined)
          fail(
            'participant.contextRef',
            'A Thing or a participant with a lifecycle requires a Domain Context.',
          );
        return;
      }
      if (requireContext(document, entity.contextRef).kind !== 'domain')
        fail(
          'context.notDomain',
          'A participant resource must belong to a Domain Context.',
        );
      return;

    case 'role':
      if (
        !isAllowedRoleContext(
          entity,
          requireContext(document, entity.contextRef),
        )
      )
        fail(
          'entity.roleContext.kind',
          `Context '${entity.contextRef}' cannot own a ${entity.kind} Role.`,
        );

      return;

    case 'evidence':
      assertEvidenceInsertable(document, entity);

      return;
  }
};

const assertEvidenceInsertable = (
  document: DomainModelDocument,
  entity: EvidenceEntityAST,
): void => {
  const context =
    entity.contextRef === undefined
      ? undefined
      : requireContext(document, entity.contextRef);
  const expectedKind = CONTEXT_KIND_BY_EVIDENCE[entity.kind];

  if (
    expectedKind !== undefined &&
    context !== undefined &&
    context.kind !== expectedKind
  ) {
    fail(
      'context.responsibility',
      `${entity.kind} must belong to a ${expectedKind} Context.`,
    );
  }

  if (entity.anchorRef !== undefined) {
    const anchor = document.entities.find(({ id }) => id === entity.anchorRef);
    if (
      (entity.kind !== 'rfp' && entity.kind !== 'proposal') ||
      anchor?.category !== 'participant' ||
      !document.entities.some(
        (candidate) =>
          isContextEntity(candidate) &&
          candidate.kind === 'domain' &&
          candidate.id === anchor.contextRef,
      )
    )
      fail(
        'entity.preContract.anchorRef.kind',
        'anchorRef requires an RFP or a Proposal and must target a participant in a Domain Context.',
      );
    if (
      entity.kind === 'proposal' &&
      document.relationships.some(
        (edge) =>
          edge.kind === 'references' &&
          edge.sourceRef === entity.id &&
          document.entities.some(
            (target) =>
              target.id === edge.targetRef &&
              isEvidenceEntity(target) &&
              target.kind === 'rfp',
          ),
      )
    )
      fail(
        'entity.proposal.anchorRef.conflictWithRfp',
        'A Proposal that answers an RFP cannot declare anchorRef.',
      );
  }

  if (entity.kind === 'contract') {
    const roleRefs = entity.roleRefs ?? [];

    for (const roleRef of roleRefs) {
      requirePartyRole(document, roleRef);
    }

    return;
  }

  if (entity.responsibleRoleRef !== undefined)
    requirePartyRole(document, entity.responsibleRoleRef);
};

export const isEvidenceWithContract = (
  entity: EntityAST,
): entity is EvidenceEntityAST =>
  isEvidenceEntity(entity) &&
  (entity.kind === 'fulfillment_request' ||
    entity.kind === 'fulfillment_confirmation' ||
    entity.kind === 'contract');
