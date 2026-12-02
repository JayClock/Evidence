import type { RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../document.js';
import {
  EVIDENCE_KIND_DEFINITIONS,
  isContextEntity,
  isContractContext,
  type ContextEntityAST,
  type EntityAST,
  type RoleEntityAST,
} from '../entity.js';
import { validateAttributes } from './attributeSemantics.js';
import { validateEvidenceEntity } from './evidenceSemantics.js';
import {
  addIssue,
  contextOf,
  entityOf,
  entityPath,
  ownerContextOf,
  signatureOf,
  type ModelIndex,
  type Path,
} from './modelIndex.js';

export const isAllowedRoleContext = (
  role: RoleEntityAST,
  context: ContextEntityAST,
): boolean =>
  context.kind === 'contract' ||
  (role.kind === 'domain' && context.kind === 'pre_contract');

export const isAllowedParentContext = (
  child: ContextEntityAST,
  parent: EntityAST | undefined,
): boolean => child.kind === 'pre_contract' && isContractContext(parent);

const validateContextEntity = (
  entity: ContextEntityAST,
  position: number,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const path = ['entities', position] as Path;
  if (entity.parentContextRef !== undefined) {
    const parent = entityOf(index, entity.parentContextRef);
    if (parent === undefined) {
      addIssue(
        ctx,
        'entity.contextRef.unresolved',
        [...path, 'parentContextRef'],
        `unknown parentContextRef '${entity.parentContextRef}'.`,
        entity.id,
      );
    }
    if (
      (parent !== undefined || entity.kind !== 'pre_contract') &&
      !isAllowedParentContext(entity, parent)
    ) {
      addIssue(
        ctx,
        'entity.parentContextRef.kind',
        [...path, 'parentContextRef'],
        'Only a Pre-contract Context may declare a parent, which must be a Contract Context.',
        entity.id,
      );
    }
  }

  const roots = entity.rootRefs;
  if (!roots?.length) return;

  if (entity.kind === 'contract') {
    const contractRoots = roots.filter(
      (ref) => signatureOf(entityOf(index, ref)) === 'evidence.contract',
    );
    if (roots.length !== 1 || contractRoots.length !== 1) {
      addIssue(
        ctx,
        'entity.contextRoots.contractCount',
        [...path, 'rootRefs'],
        'Contract Context must have exactly one root Contract.',
        entity.id,
      );
    }
  }

  for (const ref of roots) {
    const target = entityOf(index, ref);
    if (target === undefined) {
      addIssue(
        ctx,
        'relationship.endpoint.unresolved',
        [...path, 'rootRefs'],
        `rootRefs contains unknown id '${ref}'.`,
        entity.id,
      );
    } else if (ownerContextOf(target) !== entity.id) {
      addIssue(
        ctx,
        'entity.contextRoots.foreign',
        [...path, 'rootRefs'],
        `root '${ref}' must belong to this Context.`,
        entity.id,
      );
    }
  }
};

export const validateEntities = (
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  for (const [position, entity] of document.entities.entries()) {
    validateAttributes(entity, position, index, ctx);
    if (
      entity.category === 'evidence' &&
      entity.kind !== 'other_evidence' &&
      entity.stage !== undefined &&
      entity.stage !== EVIDENCE_KIND_DEFINITIONS[entity.kind].stage
    ) {
      addIssue(
        ctx,
        'entity.shape',
        ['entities', position, 'stage'],
        'Evidence stage must match its kind.',
        entity.id,
      );
    }

    if (entity.category === 'context') {
      validateContextEntity(entity, position, index, ctx);
      continue;
    }

    const path = ['entities', position] as Path;
    const context = contextOf(index, entity);
    const needsContext =
      entity.category === 'role' ||
      (entity.category === 'participant' && entity.kind === 'thing');

    if (needsContext && entity.contextRef === undefined) {
      addIssue(
        ctx,
        'entity.contextRef.missing',
        [...path, 'contextRef'],
        `${entity.category} requires contextRef.`,
        entity.id,
      );
    } else if (
      entity.contextRef !== undefined &&
      entityOf(index, entity.contextRef) === undefined
    ) {
      addIssue(
        ctx,
        'entity.contextRef.unresolved',
        [...path, 'contextRef'],
        `unknown contextRef '${entity.contextRef}'.`,
        entity.id,
      );
    } else if (entity.contextRef !== undefined && context === undefined) {
      addIssue(
        ctx,
        'entity.contextRef.notContext',
        [...path, 'contextRef'],
        `contextRef '${entity.contextRef}' must reference a Context.`,
        entity.id,
      );
    }

    if (
      entity.category === 'role' &&
      context !== undefined &&
      !isAllowedRoleContext(entity, context)
    ) {
      addIssue(
        ctx,
        'entity.roleContext.kind',
        [...path, 'contextRef'],
        `A ${entity.kind} Role cannot belong to a ${context.kind} Context.`,
        entity.id,
      );
    }
    if (
      entity.category === 'participant' &&
      entity.kind === 'party' &&
      context !== undefined &&
      context.kind !== 'domain'
    ) {
      addIssue(
        ctx,
        'entity.participantParty.contextKind',
        [...path, 'contextRef'],
        'A Participant Party with contextRef must belong to a Domain Context.',
        entity.id,
      );
    }
    if (
      entity.category === 'participant' &&
      entity.lifecycle !== undefined &&
      context?.kind !== 'domain'
    ) {
      addIssue(
        ctx,
        'entity.participant.lifecycleWithoutContext',
        [...path, 'lifecycle'],
        'Only participants in a Domain Context may declare a lifecycle.',
        entity.id,
      );
    }

    if (entity.category === 'evidence') {
      if (entity.anchorRef !== undefined) {
        const anchor = entityOf(index, entity.anchorRef);
        if (
          (entity.kind !== 'rfp' && entity.kind !== 'proposal') ||
          anchor?.category !== 'participant' ||
          contextOf(index, anchor)?.kind !== 'domain'
        ) {
          addIssue(
            ctx,
            'entity.preContract.anchorRef.kind',
            [...path, 'anchorRef'],
            'anchorRef requires an RFP or a Proposal and must target a participant in a Domain Context.',
            entity.id,
          );
        }
        if (
          entity.kind === 'proposal' &&
          document.relationships.some(
            (edge) =>
              edge.kind === 'references' &&
              edge.sourceRef === entity.id &&
              signatureOf(entityOf(index, edge.targetRef)) === 'evidence.rfp',
          )
        ) {
          addIssue(
            ctx,
            'entity.proposal.anchorRef.conflictWithRfp',
            [...path, 'anchorRef'],
            'A Proposal that answers an RFP cannot declare anchorRef.',
            entity.id,
          );
        }
      }
      validateEvidenceEntity(entity, position, context, index, ctx);
    }
    if (
      entity.category === 'participant' &&
      entity.kind === 'thing' &&
      context !== undefined &&
      context.kind !== 'domain'
    ) {
      addIssue(
        ctx,
        'entity.evidenceContext.kind',
        [...path, 'contextRef'],
        'Participant Thing must belong to a Domain Context.',
        entity.id,
      );
    }
  }

  for (const [entityId, indexed] of index.entities) {
    if (!isContextEntity(indexed.value)) continue;
    const seen = new Set<string>();
    let current: string | undefined = entityId;
    while (current !== undefined) {
      if (seen.has(current)) {
        addIssue(
          ctx,
          'entity.parentContextRef.cycle',
          [...entityPath(index, entityId), 'parentContextRef'],
          'Context parentContextRef chain cycles.',
          entityId,
        );
        break;
      }
      seen.add(current);
      const context = entityOf(index, current);
      current =
        context?.category === 'context' ? context.parentContextRef : undefined;
    }
  }
};
