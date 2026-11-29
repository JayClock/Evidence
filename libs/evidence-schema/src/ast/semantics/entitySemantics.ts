import type { RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../document.js';
import {
  EVIDENCE_KIND_DEFINITIONS,
  isContextEntity,
  type ContextEntityAST,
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

const validateContextEntity = (
  entity: ContextEntityAST,
  position: number,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const path = ['entities', position] as Path;
  if (
    entity.parentContextRef !== undefined &&
    !isContextEntity(entityOf(index, entity.parentContextRef))
  ) {
    addIssue(
      ctx,
      'entity.contextRef.unresolved',
      [...path, 'parentContextRef'],
      `parentContextRef '${entity.parentContextRef}' must reference a Context.`,
      entity.id,
    );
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
      entity.category === 'participant' &&
      entity.kind === 'party' &&
      entity.contextRef !== undefined
    ) {
      addIssue(
        ctx,
        'entity.participantParty.contextRef',
        [...path, 'contextRef'],
        'Participant Party must stay outside every Context.',
        entity.id,
      );
    }
    if (
      entity.category === 'participant' &&
      entity.domainRole !== undefined &&
      entity.kind !== 'thing'
    ) {
      addIssue(
        ctx,
        'entity.domainRole.thingOnly',
        [...path, 'domainRole'],
        'Only a Participant Thing may stand for a domain calculator or checker.',
        entity.id,
      );
    }

    if (entity.category === 'evidence') {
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
