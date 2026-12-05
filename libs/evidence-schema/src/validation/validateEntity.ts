import type { RefinementCtx } from 'zod';
import type { EntityPlacementCode } from './errors.js';
import type { DomainModelDocument } from '../model/document.js';
import {
  EVIDENCE_KIND_DEFINITIONS,
  EvidenceEntitySchema,
  isContextEntity,
  isCapabilityRole,
  isContractEntity,
  type ContextEntityAST,
  type EntityAST,
  type RoleEntityAST,
} from '../model/entity.js';
import type { RelationshipAST } from '../model/relationship.js';
import { validateAttributeSource } from './validateAttributeSource.js';
import { validateAttributes } from './validateAttribute.js';
import { isDomainParticipant } from '../queries/domainParticipant.js';
import { checkEvidencePlacement } from './validateEvidence.js';
import {
  addIssue,
  entityOf,
  ownerContextOf,
  type ModelIndex,
} from './modelIndex.js';

export const isAllowedRoleContext = (
  _role: Pick<RoleEntityAST, 'kind'>,
  context: Pick<ContextEntityAST, 'kind'>,
): boolean => context.kind === 'contract' || context.kind === 'pre_contract';

export interface EntityPlacementIssue {
  readonly code: EntityPlacementCode;
  /** Path relative to the entity, so document validation can retain exact locations. */
  readonly path: readonly (string | number)[];
  readonly message: string;
}

export type ReportPlacementIssue = (
  code: EntityPlacementCode,
  path: EntityPlacementIssue['path'],
  message: string,
) => void;

const FulfillmentMetadataSchema = EvidenceEntitySchema.pick({
  fulfillmentAction: true,
  asyncAcceptance: true,
  callbackRoleRefs: true,
});

/** Check entity placement without parsing the document or mutating it. */
export function entityPlacementIssues(
  document: DomainModelDocument,
  entity: EntityAST,
): EntityPlacementIssue[] {
  // A mutation preview has not passed the AST parser like document validation has.
  if (entity.category === 'evidence') {
    const { fulfillmentAction, asyncAcceptance, callbackRoleRefs } = entity;
    const parsed = FulfillmentMetadataSchema.safeParse({
      fulfillmentAction,
      asyncAcceptance,
      callbackRoleRefs,
    });
    if (!parsed.success)
      return parsed.error.issues.map(({ path, message }) => ({
        code: 'entity.shape',
        path,
        message,
      }));
  }

  const entities = new Map(document.entities.map((item) => [item.id, item]));
  entities.set(entity.id, entity);
  return collectPlacementIssues(entity, entities, document.relationships);
}

function collectPlacementIssues(
  entity: EntityAST,
  entities: ReadonlyMap<string, EntityAST>,
  relationships: readonly RelationshipAST[],
): EntityPlacementIssue[] {
  const issues: EntityPlacementIssue[] = [];
  const report: ReportPlacementIssue = (code, path, message) =>
    issues.push({ code, path, message });
  if (entity.category === 'context') return issues;

  const owner =
    entity.contextRef === undefined
      ? undefined
      : entities.get(entity.contextRef);
  const context = isContextEntity(owner) ? owner : undefined;
  const needsContext =
    entity.category === 'role' ||
    (entity.category === 'participant' && entity.kind === 'thing');
  if (entity.contextRef === undefined) {
    if (needsContext) {
      report(
        'entity.contextRef.missing',
        ['contextRef'],
        `${entity.category} requires contextRef.`,
      );
    }
  } else if (owner === undefined) {
    report(
      'entity.contextRef.unresolved',
      ['contextRef'],
      `unknown contextRef '${entity.contextRef}'.`,
    );
  } else if (context === undefined) {
    report(
      'entity.contextRef.notContext',
      ['contextRef'],
      `contextRef '${entity.contextRef}' must reference a Context.`,
    );
  }

  switch (entity.category) {
    case 'role':
      if (context !== undefined && !isAllowedRoleContext(entity, context)) {
        report(
          'entity.roleContext.kind',
          ['contextRef'],
          `A ${entity.kind} Role cannot belong to a ${context.kind} Context.`,
        );
      }
      break;
    case 'participant': {
      const inDomain = isDomainParticipant(entity, entities);
      if (context !== undefined && !inDomain) {
        if (entity.kind === 'party') {
          report(
            'entity.participantParty.contextKind',
            ['contextRef'],
            'A Participant Party with contextRef must belong to a Domain Context.',
          );
        } else {
          report(
            'entity.evidenceContext.kind',
            ['contextRef'],
            'Participant Thing must belong to a Domain Context.',
          );
        }
      }
      if (entity.lifecycle !== undefined && !inDomain) {
        report(
          'entity.participant.lifecycleWithoutContext',
          ['lifecycle'],
          'Only participants in a Domain Context may declare a lifecycle.',
        );
      }
      break;
    }
    case 'evidence':
      checkEvidencePlacement(entity, context, entities, relationships, report);
      break;
  }
  return issues;
}

const validateContextRoots = (
  entity: ContextEntityAST,
  position: number,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const roots = entity.rootRefs;
  if (!roots?.length) return;
  const path = ['entities', position, 'rootRefs'];

  if (entity.kind === 'contract') {
    const contractRoots = roots.filter((ref) =>
      isContractEntity(entityOf(index, ref)),
    );
    if (roots.length !== 1 || contractRoots.length !== 1) {
      addIssue(
        ctx,
        'entity.contextRoots.contractCount',
        path,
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
        path,
        `rootRefs contains unknown id '${ref}'.`,
        entity.id,
      );
    } else if (ownerContextOf(target) !== entity.id) {
      addIssue(
        ctx,
        'entity.contextRoots.foreign',
        path,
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
  const entities = new Map(
    [...index.entities].map(([id, { value }]) => [id, value]),
  );
  for (const [position, entity] of document.entities.entries()) {
    const capabilityPath = ['entities', position, 'capabilities'];
    if (entity.category === 'role') {
      if (entity.capabilities && !isCapabilityRole(entity))
        addIssue(
          ctx,
          'role.capability.forbidden',
          capabilityPath,
          'Only domain and third-party roles can declare capabilities.',
          entity.id,
        );
      if (
        isCapabilityRole(entity) &&
        !entity.capabilities?.length &&
        document.relationships.some(
          (edge) =>
            edge.kind === 'references' &&
            edge.targetRef === entity.id &&
            entities.get(edge.sourceRef)?.category === 'evidence',
        )
      )
        addIssue(
          ctx,
          'role.capability.required',
          capabilityPath,
          'Referenced boundary role requires an operation contract.',
          entity.id,
        );
      const unique = (names: string[], path: (string | number)[]) => {
        if (new Set(names).size !== names.length)
          addIssue(
            ctx,
            'role.capability.duplicate',
            path,
            'Operation names, field names and error codes must be unique within their list.',
            entity.id,
          );
      };
      unique(
        (entity.capabilities ?? []).map((op) => op.name),
        capabilityPath,
      );
      for (const [i, op] of (entity.capabilities ?? []).entries()) {
        for (const key of ['inputs', 'outputs'] as const)
          unique(
            op[key].map((f) => f.name),
            [...capabilityPath, i, key],
          );
        unique(
          op.errors.map((e) => e.code),
          [...capabilityPath, i, 'errors'],
        );
      }
    }
    for (const [i, attr] of (entity.attributes ?? []).entries()) {
      if (attr.source?.kind !== 'capability-output') continue;
      const issue = validateAttributeSource(
        entity,
        attr,
        entities,
        document.relationships,
      );
      if (issue)
        addIssue(
          ctx,
          issue.code ?? 'attribute.source',
          ['entities', position, 'attributes', i, 'source'],
          issue.reason,
          entity.id,
        );
    }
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

    for (const { code, path, message } of collectPlacementIssues(
      entity,
      entities,
      document.relationships,
    )) {
      addIssue(ctx, code, ['entities', position, ...path], message, entity.id);
    }
    if (entity.category === 'context')
      validateContextRoots(entity, position, index, ctx);
  }
};
