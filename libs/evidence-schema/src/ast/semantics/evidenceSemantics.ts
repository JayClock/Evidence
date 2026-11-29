import type { RefinementCtx } from 'zod';
import type { ContextEntityAST, EvidenceEntityAST } from '../entity.js';
import {
  addIssue,
  entityOf,
  ownerContextOf,
  rootContractOf,
  signatureOf,
  type ModelIndex,
  type Path,
} from './modelIndex.js';

const validateEvidenceResponsibility = (
  entity: EvidenceEntityAST,
  position: number,
  context: ContextEntityAST | undefined,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const path = ['entities', position, 'responsibleRoleRef'] as Path;
  if (entity.responsibleRoleRef === undefined) return;

  const role = entityOf(index, entity.responsibleRoleRef);
  if (role === undefined) {
    addIssue(
      ctx,
      'entity.responsibleRole.unresolved',
      path,
      `unknown responsibleRoleRef '${entity.responsibleRoleRef}'.`,
      entity.id,
    );
    return;
  }
  if (signatureOf(role) !== 'role.party') {
    addIssue(
      ctx,
      'entity.responsibleRole.notPartyRole',
      path,
      `responsibleRoleRef '${entity.responsibleRoleRef}' must reference a Party Role.`,
      entity.id,
    );
    return;
  }

  const parent = entityOf(index, context?.parentContextRef);
  const owner =
    context?.kind === 'pre_contract' &&
    parent?.category === 'context' &&
    parent.kind === 'contract'
      ? parent
      : context;
  const expectedContext = owner?.id ?? entity.contextRef;
  if (
    expectedContext !== undefined &&
    ownerContextOf(role) !== expectedContext
  ) {
    addIssue(
      ctx,
      'entity.responsibleRole.foreign',
      path,
      `responsible Role '${entity.responsibleRoleRef}' must belong to Context '${String(expectedContext)}'.`,
      entity.id,
    );
    return;
  }

  const contract = rootContractOf(owner, index);
  if (
    owner?.kind === 'contract' &&
    contract?.roleRefs?.length === 2 &&
    !contract.roleRefs.includes(entity.responsibleRoleRef)
  ) {
    addIssue(
      ctx,
      'entity.responsibleRole.foreign',
      path,
      `responsible Role '${entity.responsibleRoleRef}' must be bound by Contract '${contract.id}'.`,
      entity.id,
    );
  }
};

const validateContractEntity = (
  entity: EvidenceEntityAST,
  position: number,
  context: ContextEntityAST | undefined,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const path = ['entities', position] as Path;
  if (context !== undefined && context.kind !== 'contract') {
    addIssue(
      ctx,
      'entity.evidenceContext.kind',
      [...path, 'contextRef'],
      'Contract must belong to a Contract Context.',
      entity.id,
    );
  }
  const roleRefs = entity.roleRefs;
  if (roleRefs === undefined) return;
  if (new Set(roleRefs).size !== roleRefs.length || roleRefs.length > 2) {
    addIssue(
      ctx,
      'entity.roleRefs.count',
      [...path, 'roleRefs'],
      'A Contract cannot declare duplicate Party Roles or more than two.',
      entity.id,
    );
  }
  for (const ref of roleRefs) {
    const role = entityOf(index, ref);
    if (role === undefined) {
      addIssue(
        ctx,
        'entity.roleRefs.unresolved',
        [...path, 'roleRefs'],
        `unknown roleRef '${ref}'.`,
        entity.id,
      );
    } else if (signatureOf(role) !== 'role.party') {
      addIssue(
        ctx,
        'entity.roleRefs.notPartyRole',
        [...path, 'roleRefs'],
        `roleRef '${ref}' must reference a Party Role.`,
        entity.id,
      );
    } else if (
      entity.contextRef !== undefined &&
      ownerContextOf(role) !== entity.contextRef
    ) {
      addIssue(
        ctx,
        'entity.roleRefs.foreign',
        [...path, 'roleRefs'],
        `Party Role '${ref}' must belong to the Contract Context.`,
        entity.id,
      );
    }
  }
};

export const validateEvidenceEntity = (
  entity: EvidenceEntityAST,
  position: number,
  context: ContextEntityAST | undefined,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const path: Path = ['entities', position];
  if (
    entity.fulfillmentAction !== undefined &&
    entity.kind !== 'fulfillment_request'
  ) {
    addIssue(
      ctx,
      'entity.shape',
      [...path, 'fulfillmentAction'],
      'Only a fulfillment request may declare a fulfillment action.',
      entity.id,
    );
  }
  if (
    entity.asyncAcceptance === true &&
    entity.kind !== 'fulfillment_request'
  ) {
    addIssue(
      ctx,
      'entity.shape',
      [...path, 'asyncAcceptance'],
      'Only a fulfillment request may be accepted for asynchronous processing.',
      entity.id,
    );
  }
  if (entity.callbackRoleRefs !== undefined) {
    const seen = new Set<string>();
    for (const [i, ref] of entity.callbackRoleRefs.entries()) {
      const role = entityOf(index, ref);
      if (
        entity.kind !== 'fulfillment_confirmation' ||
        signatureOf(role) !== 'role.third_party' ||
        (entity.contextRef !== undefined &&
          ownerContextOf(role) !== entity.contextRef) ||
        seen.has(ref)
      ) {
        addIssue(
          ctx,
          'entity.shape',
          [...path, 'callbackRoleRefs', i],
          'Callback roles are unique third-party roles in the confirmation Context.',
          entity.id,
        );
      }
      seen.add(ref);
    }
  }

  if (entity.kind === 'contract') {
    validateContractEntity(entity, position, context, index, ctx);
    return;
  }
  validateEvidenceResponsibility(entity, position, context, index, ctx);
  if (
    (entity.kind === 'fulfillment_request' ||
      entity.kind === 'fulfillment_confirmation') &&
    context !== undefined &&
    context.kind !== 'contract'
  ) {
    addIssue(
      ctx,
      'entity.evidenceContext.kind',
      [...path, 'contextRef'],
      `${entity.kind} must belong to a Contract Context.`,
      entity.id,
    );
  }
  if (
    (entity.kind === 'rfp' || entity.kind === 'proposal') &&
    context !== undefined &&
    context.kind !== 'pre_contract'
  ) {
    addIssue(
      ctx,
      'entity.evidenceContext.kind',
      [...path, 'contextRef'],
      `${entity.kind} must belong to a Pre-contract Context.`,
      entity.id,
    );
  }
};
