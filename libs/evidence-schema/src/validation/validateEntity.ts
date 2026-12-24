import type { EntityPlacementCode } from './errors.js';
import type { DomainModelDocument } from '../model/document.js';
import { z } from 'zod';
import {
  ownerContextOf,
  contractRoleCountMessage,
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
import {
  contractSourceIssue,
  validateAttributeSource,
} from './validateAttributeSource.js';
import { validateAttributes } from './validateAttribute.js';
import { checkEvidencePlacement } from './validateEvidence.js';
import {
  addIssue,
  entityOf,
  type IssueContext,
  type ModelIndex,
} from './modelIndex.js';

export const isAllowedRoleContext = (
  role: Pick<RoleEntityAST, 'kind'>,
  context: Pick<ContextEntityAST, 'kind'>,
): boolean =>
  context.kind === 'contract' ||
  context.kind === 'pre_contract' ||
  (context.kind === 'domain' && role.kind === 'party');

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

const FulfillmentMetadataSchema = z.object({
  fulfillmentAction: EvidenceEntitySchema.shape.fulfillmentAction,
  asyncAcceptance: EvidenceEntitySchema.shape.asyncAcceptance,
  callbackRoleRefs: EvidenceEntitySchema.shape.callbackRoleRefs,
});

/** Check entity placement without parsing the document or mutating it. */
export function entityPlacementIssues(
  document: DomainModelDocument,
  entity: EntityAST,
): EntityPlacementIssue[] {
  if (entity.category !== 'context' && entity.contextRef === undefined)
    return [
      {
        code: 'entity.contextRef.missing',
        path: ['contextRef'],
        message: '业务对象必须声明所属上下文。',
      },
    ];
  if (isContractEntity(entity)) {
    const message = contractRoleCountMessage(entity.roleRefs);
    if (message)
      return [{ code: 'entity.roleRefs.count', path: ['roleRefs'], message }];
  }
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
        path: path.map((part) =>
          typeof part === 'symbol' ? String(part) : part,
        ),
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

  const owner = entities.get(entity.contextRef);
  const context = isContextEntity(owner) ? owner : undefined;
  if (owner === undefined) {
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
      const roles = entity.roleRefs ?? [];
      if (new Set(roles).size !== roles.length)
        report(
          'entity.roleRefs.count',
          ['roleRefs'],
          'Domain write roles must be unique.',
        );
      for (const [position, ref] of roles.entries()) {
        const role = entities.get(ref);
        if (
          role?.category !== 'role' ||
          role.kind !== 'party' ||
          role.contextRef !== entity.contextRef
        )
          report(
            !role
              ? 'entity.roleRefs.unresolved'
              : ownerContextOf(role) !== entity.contextRef
                ? 'entity.roleRefs.foreign'
                : 'entity.roleRefs.notPartyRole',
            ['roleRefs', position],
            'A participant write role must be a party role in the same domain.',
          );
      }
      if (context !== undefined && context.kind !== 'domain') {
        if (entity.kind === 'party') {
          report(
            'entity.participantParty.contextKind',
            ['contextRef'],
            'Participant Party must belong to a Domain Context.',
          );
        } else {
          report(
            'entity.evidenceContext.kind',
            ['contextRef'],
            'Participant Thing must belong to a Domain Context.',
          );
        }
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
  ctx: IssueContext,
): void => {
  const roots = entity.rootRefs;
  const path = ['entities', position, 'rootRefs'];
  if (!roots?.length) {
    if (entity.kind !== 'pre_contract')
      addIssue(
        ctx,
        'entity.contextRoots.required',
        path,
        '上下文必须声明根对象。',
        entity.id,
      );
    return;
  }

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
  ctx: IssueContext,
): void => {
  const entities = new Map(
    [...index.entities].map(([id, { value }]) => [id, value]),
  );
  for (const [position, entity] of document.entities.entries()) {
    const outgoing = index.outgoing.get(entity.id) ?? [];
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
        index.targetsOfEvidence.has(entity.id)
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
        for (const [j, change] of (op.storyStateChanges ?? []).entries()) {
          const target = entityOf(index, change.entityRef)?.attributes?.find(
            ({ name }) => name === change.field,
          );
          const identity = op.outputs.find(
            ({ name }) => name === change.instanceIdOutput,
          );
          const before = op.outputs.find(
            ({ name }) => name === change.beforeOutput,
          );
          const after = op.outputs.find(
            ({ name }) => name === change.afterOutput,
          );
          if (
            !target ||
            target.name === 'id' ||
            identity?.valueType !== 'id' ||
            before?.valueType !== target.valueType ||
            after?.valueType !== target.valueType ||
            identity === before ||
            identity === after ||
            before === after
          )
            addIssue(
              ctx,
              'role.capability.storyStateChange',
              [...capabilityPath, i, 'storyStateChanges', j],
              '业务状态变化需要已声明的目标字段、独立的对象 ID 输出和两个与目标字段同类型的不同输出。',
              entity.id,
            );
        }
      }
    }
    for (const [i, attr] of (entity.attributes ?? []).entries()) {
      if (attr.immutable && entity.category !== 'participant')
        addIssue(
          ctx,
          'attribute.shape',
          ['entities', position, 'attributes', i, 'immutable'],
          'Only participant attributes can be immutable.',
          entity.id,
        );
      const issue =
        attr.source?.kind === 'capability-output'
          ? validateAttributeSource(entity, attr, entities, outgoing)
          : contractSourceIssue(entity, attr.source, entities);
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
      outgoing,
    )) {
      addIssue(ctx, code, ['entities', position, ...path], message, entity.id);
    }
    if (entity.category === 'context')
      validateContextRoots(entity, position, index, ctx);
  }
};
