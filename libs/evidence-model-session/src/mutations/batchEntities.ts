import { rebindResponsibleRoleMutator } from './businessBindings.js';
import { upsertRelationships } from './batchRelationships.js';
import { z } from 'zod';
import {
  AttributeASTSchema,
  AttributeNameSchema,
  BindKeyDataSourceInputSchema,
  CapabilityOperationSchema,
  CardinalityASTSchema,
  ContextKindSchema,
  EntityKeySchema,
  EvidenceKindSchema,
  EvidenceStageSchema,
  FulfillmentActionSchema,
  ParticipantKindSchema,
  RoleKindSchema,
  AttributeSourceSchema,
  SplitEvidenceToPairInputSchema,
  type AttributeAST,
  type DomainModelDocument,
  type EntityAST,
} from '@evidence/schema';
import { nonEmptyText } from '../operators/inputSchemas.js';
import {
  addAttributeMutator,
  updateAttributeMutator,
  removeAttributeMutator,
} from './attributeMutations.js';
import {
  defineRoleCapabilityMutator,
  removeRoleCapabilityMutator,
} from './capabilityMutations.js';
import {
  allocateEntityIdentities,
  createEntityMutator,
  renameEntityMutator,
  replaceContextRootsMutator,
  updateEntityMutator,
} from './entityMutations.js';
import { splitEvidenceToPairMutator } from './evidenceGrowth.js';
import { bindKeyDataSourceMutator } from './fieldSource.js';
import { fail } from './guards.js';
import {
  EntityRefSchema,
  entityIdOf,
  findEntityByRef,
  resolveEntityInDraft,
} from './resolveRef.js';
import { RuleBindingsDraftSchema, resolveRuleBindings } from './batchRules.js';

const SourceDraftSchema = z.discriminatedUnion('kind', [
  AttributeSourceSchema.options[0],
  AttributeSourceSchema.options[1].extend({ entityRef: EntityRefSchema }),
  AttributeSourceSchema.options[2].extend({ roleRef: EntityRefSchema }),
]);
export const AttributeDraftSchema = AttributeASTSchema.extend({
  source: SourceDraftSchema.optional(),
});
const AttributePatchSchema = AttributeDraftSchema.partial().extend({
  keyData: z.boolean().optional(),
  immutable: z.literal(true).nullish(),
});
const decisions = BindKeyDataSourceInputSchema.shape.decision.options;
export const FieldSourceDecisionSchema = z.discriminatedUnion('kind', [
  decisions[0],
  decisions[1].extend({ source: SourceDraftSchema }),
  decisions[2].extend({
    rule: decisions[2].shape.rule.extend({ bindings: RuleBindingsDraftSchema }),
  }),
  decisions[3],
]);
const request = SplitEvidenceToPairInputSchema.shape.request.options;
const SplitRequestDraftSchema = z.discriminatedUnion('mode', [
  request[0].extend({ responsibleRoleRef: EntityRefSchema.optional() }),
  request[1].extend({ ref: EntityRefSchema }),
]);
const TransformSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('promote_to_confirmation'),
    requestRef: EntityRefSchema,
  }),
  z.strictObject({
    kind: z.literal('split_to_pair'),
    request: SplitRequestDraftSchema,
    fulfillerRoleRef: EntityRefSchema.optional(),
    inputAttributes: SplitEvidenceToPairInputSchema.shape.inputAttributes,
  }),
]);
export const UpsertEntityItemSchema = z.strictObject({
  ref: EntityRefSchema.optional(),
  key: EntityKeySchema.optional(),
  name: nonEmptyText.optional(),
  label: nonEmptyText.optional(),
  category: z.enum(['context', 'role', 'participant', 'evidence']).optional(),
  kind: z
    .union([
      ContextKindSchema,
      RoleKindSchema,
      ParticipantKindSchema,
      EvidenceKindSchema,
    ])
    .optional(),
  aliases: z.array(nonEmptyText).nullish(),
  notes: nonEmptyText.nullish(),
  contextRef: EntityRefSchema.nullish(),
  stage: EvidenceStageSchema.nullish(),
  responsibleRoleRef: EntityRefSchema.nullish(),
  roleRefs: z.array(EntityRefSchema).nullish(),
  callbackRoleRefs: z.array(EntityRefSchema).min(1).nullish(),
  asyncAcceptance: z.literal(true).nullish(),
  fulfillmentAction: FulfillmentActionSchema.nullish(),
  entryPlacement: z.enum(['anchored', 'top_level']).nullish(),
  subjectMatter: z.literal('service').nullish(),
  attributes: z
    .strictObject({
      upsert: z
        .array(
          z.union([
            AttributeDraftSchema,
            z.strictObject({
              attributeName: AttributeNameSchema,
              patch: AttributePatchSchema,
            }),
          ]),
        )
        .optional(),
      remove: z.array(AttributeNameSchema).optional(),
      cascade: z.boolean().optional(),
    })
    .optional(),
  keyDataSources: z
    .array(
      z.strictObject({
        attribute: AttributeNameSchema,
        decision: FieldSourceDecisionSchema,
      }),
    )
    .optional(),
  capabilities: z
    .strictObject({
      upsert: z.array(CapabilityOperationSchema).optional(),
      remove: z.array(AttributeNameSchema).optional(),
      cascade: z.boolean().optional(),
    })
    .optional(),
  rootRefs: z.array(EntityRefSchema).optional(),
  references: z
    .array(
      z.strictObject({
        targetRef: EntityRefSchema,
        label: nonEmptyText.optional(),
        targetCardinality: CardinalityASTSchema.optional(),
      }),
    )
    .optional(),
  transform: TransformSchema.optional(),
});
export const UpsertEntitiesInputSchema = z.strictObject({
  entities: z.array(UpsertEntityItemSchema).min(1),
});
type EntityItem = z.output<typeof UpsertEntityItemSchema>;

function resolveSource(
  draft: DomainModelDocument,
  source: z.output<typeof SourceDraftSchema>,
) {
  if (source.kind === 'reference')
    return { ...source, entityRef: entityIdOf(draft, source.entityRef) };
  if (source.kind === 'capability-output')
    return { ...source, roleRef: entityIdOf(draft, source.roleRef) };
  return source;
}

export function bindFieldSource(
  draft: DomainModelDocument,
  evidenceRef: string,
  attribute: string,
  decision: z.output<typeof FieldSourceDecisionSchema>,
) {
  if (decision.kind === 'direct')
    decision = { ...decision, source: resolveSource(draft, decision.source) };
  if (decision.kind === 'derived')
    decision = {
      ...decision,
      rule: {
        ...decision.rule,
        bindings: resolveRuleBindings(draft, decision.rule.bindings),
      },
    };
  return bindKeyDataSourceMutator(draft, { evidenceRef, attribute, decision });
}

function entityPatch(
  draft: DomainModelDocument,
  item: EntityItem,
  category: EntityAST['category'],
) {
  const {
    contextRef,
    responsibleRoleRef,
    roleRefs,
    callbackRoleRefs,
    aliases,
    notes,
    stage,
    asyncAcceptance,
    fulfillmentAction,
    entryPlacement,
    subjectMatter,
  } = item;
  const fields = {
    contextRef,
    responsibleRoleRef,
    roleRefs,
    callbackRoleRefs,
    aliases,
    notes,
    stage,
    asyncAcceptance,
    fulfillmentAction,
    entryPlacement,
    subjectMatter,
  };
  const patch = Object.fromEntries(
    Object.entries(fields)
      .filter(([, value]) => value !== undefined)
      .map(([field, value]) => {
        if (
          category !== 'evidence' &&
          field !== 'aliases' &&
          field !== 'notes' &&
          !(field === 'contextRef' && category !== 'context') &&
          !(field === 'roleRefs' && category === 'participant')
        )
          fail(
            'entity.shape',
            `字段 ${field} 不适用于 ${item.ref ?? item.key}。`,
          );
        if (value !== null) {
          if (field.endsWith('Refs'))
            return [
              field,
              (value as string[]).map((ref) => entityIdOf(draft, ref)),
            ];
          if (field.endsWith('Ref'))
            return [field, entityIdOf(draft, value as string)];
        }
        return [field, value ?? undefined];
      }),
  );
  return patch;
}

const creationOrder = ['context', 'role', 'participant', 'evidence'];
export function upsertEntities(
  draft: DomainModelDocument,
  { entities }: z.output<typeof UpsertEntitiesInputSchema>,
) {
  const entries = entities.map((item) => {
    const entity = item.ref ? findEntityByRef(draft, item.ref) : undefined;
    return { item, entity, key: item.key ?? (entity ? entity.key : item.ref) };
  });
  const creations = entries.filter(({ entity }) => !entity);
  for (const { item, key } of creations) {
    if (item.ref && !item.category) resolveEntityInDraft(draft, item.ref);
    if (!key || !item.category || !item.kind || !item.label)
      fail(
        'entity.shape',
        `创建 ${item.ref ?? key ?? '业务对象'} 需要 key、category、kind 和 label。`,
      );
  }
  const identities = allocateEntityIdentities(
    draft,
    creations.map(({ key }) => key!),
  );
  const pending = creations.map(({ item }, index) => ({
    item,
    identity: identities[index]!,
  }));
  pending.sort(
    (a, b) =>
      creationOrder.indexOf(a.item.category!) -
      creationOrder.indexOf(b.item.category!),
  );
  for (const { item, identity } of pending) {
    const { kind, category, label, name = identity.key } = item;
    const attributes = item.attributes?.upsert?.flatMap((field) => {
      if ('patch' in field) return [];
      const { source: _source, ...definition } = field;
      return [definition];
    });
    createEntityMutator(draft, {
      type: 'entity',
      ...identity,
      kind,
      category,
      label,
      name,
      ...(attributes?.length && { attributes }),
      ...entityPatch(draft, item, category!),
    } as EntityAST);
  }
  const createdIds = identities.map(({ id }) => id);
  for (const { item, entity, key } of entries) {
    const id = entity?.id ?? entityIdOf(draft, key!);
    if (entity) {
      if (
        (item.category && item.category !== entity.category) ||
        (item.kind && item.kind !== entity.kind)
      )
        fail('entity.shape', `请对 ${entity.key} 使用显式结构变换。`);
      const { name, label, key: nextKey } = item;
      const patch = entityPatch(draft, item, entity.category);
      if (
        Object.hasOwn(patch, 'responsibleRoleRef') &&
        !Object.hasOwn(patch, 'contextRef')
      ) {
        rebindResponsibleRoleMutator(draft, {
          evidenceRef: id,
          responsibleRoleRef: patch.responsibleRoleRef as string | undefined,
        });
        delete patch.responsibleRoleRef;
      }
      if (Object.keys(patch).length) updateEntityMutator(draft, id, patch);
      if (label !== undefined || name !== undefined || nextKey !== undefined)
        renameEntityMutator(draft, { entityId: id, name, label, key: nextKey });
    }
    if (item.rootRefs)
      replaceContextRootsMutator(
        draft,
        id,
        item.rootRefs.map((ref) => entityIdOf(draft, ref)),
      );
    for (const operation of item.capabilities?.upsert ?? [])
      defineRoleCapabilityMutator(draft, { roleRef: id, operation });
  }
  for (const { item, entity, key } of entries) {
    const id = entity?.id ?? entityIdOf(draft, key!);
    for (const field of item.attributes?.upsert ?? []) {
      if ('patch' in field) {
        const { immutable, source, ...patch } = field.patch;
        updateAttributeMutator(draft, id, field.attributeName, {
          ...patch,
          ...(immutable !== undefined && { immutable: immutable ?? undefined }),
          ...(source && { source: resolveSource(draft, source) }),
        });
      } else if (entity || field.source) {
        const attribute: AttributeAST = field.source
          ? { ...field, source: resolveSource(draft, field.source) }
          : field;
        if (
          resolveEntityInDraft(draft, id).attributes?.some(
            ({ name }) => name === attribute.name,
          )
        )
          updateAttributeMutator(draft, id, attribute.name, attribute);
        else addAttributeMutator(draft, id, attribute);
      }
    }
    for (const attribute of item.attributes?.remove ?? [])
      removeAttributeMutator(draft, id, attribute, {
        cascade: item.attributes?.cascade,
      });
    if (item.references?.length)
      createdIds.push(
        ...upsertRelationships(draft, {
          relationships: item.references.map((reference) => ({
            ...reference,
            kind: 'references',
            sourceRef: id,
          })),
        }).createdIds,
      );
    for (const { attribute, decision } of item.keyDataSources ?? [])
      createdIds.push(
        ...bindFieldSource(draft, id, attribute, decision).createdIds,
      );
    for (const operation of item.capabilities?.remove ?? [])
      removeRoleCapabilityMutator(draft, {
        roleRef: id,
        operation,
        cascade: item.capabilities?.cascade,
      });
    if (!item.transform) continue;
    const transform = item.transform;
    if (transform.kind === 'promote_to_confirmation') {
      const evidence = resolveEntityInDraft(draft, id, 'other_evidence');
      if (
        evidence.category !== 'evidence' ||
        (evidence.stage && evidence.stage !== 'fulfillment')
      )
        fail('entity.shape', '只能升格履约阶段或未指定阶段的普通凭证。');
      createdIds.push(
        ...splitEvidenceToPairMutator(draft, {
          evidenceRef: id,
          request: {
            mode: 'reuse',
            ref: entityIdOf(draft, transform.requestRef),
          },
        }).createdIds,
      );
    } else {
      const { request, fulfillerRoleRef, inputAttributes } = transform;
      createdIds.push(
        ...splitEvidenceToPairMutator(draft, {
          evidenceRef: id,
          request:
            request.mode === 'reuse'
              ? { ...request, ref: entityIdOf(draft, request.ref) }
              : {
                  ...request,
                  responsibleRoleRef:
                    request.responsibleRoleRef &&
                    entityIdOf(draft, request.responsibleRoleRef),
                },
          fulfillerRoleRef:
            fulfillerRoleRef && entityIdOf(draft, fulfillerRoleRef),
          inputAttributes,
        }).createdIds,
      );
    }
  }
  return { createdIds };
}

export function summarizeEntities({
  entities,
}: z.output<typeof UpsertEntitiesInputSchema>) {
  if (entities.length !== 1) return `保存 ${entities.length} 个业务对象`;
  const [item] = entities;
  if (!item) return '保存业务对象';
  if (item.ref && item.label) return `重命名「${item.label}」`;
  if (item.ref && item.key) return `修改业务键「${item.key}」`;
  if (item.responsibleRoleRef !== undefined) return '切换责任角色';
  if (item.transform?.kind === 'split_to_pair') return '从凭证形成履约对';
  if (item.transform?.kind === 'promote_to_confirmation')
    return '升格为履约确认';
  if (item.attributes || item.keyDataSources) return '修改字段';
  return item.label ? `保存业务对象「${item.label}」` : '保存业务对象';
}
