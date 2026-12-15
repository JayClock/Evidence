import { z } from 'zod';
import {
  AttributeNameSchema,
  CapabilityOperationSchema,
  CardinalityASTSchema,
  EVIDENCE_TIME_ATTRIBUTES,
  NamedEntitySchema,
  canonicalTimeRoleForName,
  type AttributeAST,
  type DomainModelDocument,
  type EvidenceKind,
} from '@evidence/schema';
import { nonEmptyText } from '../operators/inputSchemas.js';
import {
  AttributeDraftSchema,
  FieldSourceDecisionSchema,
  bindFieldSource,
  upsertEntities,
  type UpsertEntityItemSchema,
} from './batchEntities.js';
import {
  upsertRelationships,
  type UpsertRelationshipItemSchema,
} from './batchRelationships.js';
import { EntityRefSchema, entityIdOf } from './resolveRef.js';

export const NamedDraftSchema = NamedEntitySchema.partial({ name: true });
export const attributes = z.array(AttributeDraftSchema).optional();
export const keyDataSources = z
  .record(AttributeNameSchema, FieldSourceDecisionSchema)
  .optional();

export const TraceEdgeDraftSchema = z.strictObject({
  targetRef: EntityRefSchema.describe('上游凭证、本地边界角色或域内参与者。'),
  label: nonEmptyText.optional(),
  cardinality: CardinalityASTSchema.optional().describe(
    '上游对象的基数。指向 domain、third_party 或 context 边界角色时不能声明基数。',
  ),
});
export const tracesTo = z
  .array(TraceEdgeDraftSchema)
  .default([])
  .describe('从当前下游对象指向上游对象的引用。');
export const PartyRoleGrowthDraftSchema = NamedDraftSchema.extend({
  kind: z.literal('party').optional(),
  playedBy: EntityRefSchema.optional().describe(
    '扮演该角色的 participant.party。grow_contract 必须用 roles[].playedBy 绑定合同和签约前渠道的当事方角色；新当事方在 domainParticipants 中声明 kind: party，否则对应 API 路由可能没有合法调用方。',
  ),
});
const CapabilityBoundaryRoleDraftSchema = NamedDraftSchema.extend({
  kind: z.enum(['domain', 'third_party']),
  capabilities: z.array(CapabilityOperationSchema).optional(),
});
const ContextRoleDraftSchema = NamedDraftSchema.extend({
  kind: z.literal('context'),
  capabilities: z.array(CapabilityOperationSchema).optional(),
  playedBy:
    EntityRefSchema.optional().describe('扮演该角色的另一上下文的合同。'),
});
const EvidenceRoleDraftSchema = NamedDraftSchema.extend({
  kind: z.literal('evidence'),
  playedBy: EntityRefSchema.optional().describe(
    '扮演该角色的跨上下文时点凭证或本地 context 角色。',
  ),
});
export const TraceBoundaryRoleDraftSchema = z.discriminatedUnion('kind', [
  CapabilityBoundaryRoleDraftSchema,
  ContextRoleDraftSchema,
  EvidenceRoleDraftSchema,
]);
const ParticipantBaseDraftSchema = NamedDraftSchema.extend({
  contextRef: EntityRefSchema.optional(),
  attributes,
});
export const ParticipantGrowthDraftSchema = z.discriminatedUnion('kind', [
  ParticipantBaseDraftSchema.extend({ kind: z.literal('party') }),
  ParticipantBaseDraftSchema.extend({ kind: z.literal('thing'), tracesTo }),
]);

type PartyRoleDraft = z.output<typeof PartyRoleGrowthDraftSchema>;
type TraceBoundaryRoleDraft = z.output<typeof TraceBoundaryRoleDraftSchema>;
type EntityItem = z.output<typeof UpsertEntityItemSchema>;
export type GrowthEdge = z.output<typeof UpsertRelationshipItemSchema>;

export function referenceEdges(
  sourceRef: string,
  edges: z.output<typeof tracesTo>,
): GrowthEdge[] {
  return edges.map(({ targetRef, label, cardinality }) => ({
    kind: 'references',
    sourceRef,
    targetRef,
    label,
    targetCardinality: cardinality,
  }));
}

export function participantEdges(
  participants: readonly {
    key: string;
    kind: 'party' | 'thing';
    tracesTo?: z.output<typeof tracesTo>;
  }[],
) {
  return participants.flatMap((member) =>
    member.kind === 'thing'
      ? referenceEdges(member.key, member.tracesTo ?? [])
      : [],
  );
}

export function writeRoles(
  draft: DomainModelDocument,
  contextRef: string,
  roles: (PartyRoleDraft | TraceBoundaryRoleDraft)[],
) {
  const entities: EntityItem[] = [];
  const relationships: GrowthEdge[] = [];
  for (const role of roles) {
    const { key, name, label } = role;
    const kind = role.kind ?? 'party';
    entities.push({
      key,
      name,
      label,
      contextRef,
      category: 'role',
      kind,
      ...('capabilities' in role &&
        role.capabilities && { capabilities: { upsert: role.capabilities } }),
    });
    const provider = 'playedBy' in role ? role.playedBy : undefined;
    if (provider)
      relationships.push({
        sourceRef: provider,
        targetRef: key,
        kind: 'plays_role',
        label: `扮演${label}`,
      });
  }
  return [
    ...upsertEntities(draft, { entities }).createdIds,
    ...upsertRelationships(draft, { relationships }).createdIds,
  ];
}

export const SERVICE_ID_ATTRIBUTE: AttributeAST = {
  name: 'id',
  label: '实例编号',
  meaning: '服务端生成的资源实例唯一标识。',
  valueType: 'id',
  required: true,
};

export function withServiceId(
  fields: readonly AttributeAST[] = [],
): AttributeAST[] {
  return fields.some(({ name }) => name === SERVICE_ID_ATTRIBUTE.name)
    ? [...fields]
    : [{ ...SERVICE_ID_ATTRIBUTE }, ...fields];
}

export function participantEntity(
  contextRef: string,
  participant: Pick<
    z.output<typeof ParticipantGrowthDraftSchema>,
    'key' | 'name' | 'label' | 'kind' | 'attributes'
  >,
): EntityItem {
  const { key, name, label, kind, attributes } = participant;
  return {
    category: 'participant',
    key,
    name,
    label,
    kind,
    contextRef,
    attributes: { upsert: withServiceId(attributes) },
  };
}

export function evidenceAttributes(
  kind: EvidenceKind,
  fields: AttributeAST[] | undefined,
  deadlineMeaning?: string,
  ownFacts = false,
) {
  const attributes = new Map(
    withServiceId(fields).map((field) => {
      const timeRole =
        field.timeRole ?? canonicalTimeRoleForName(kind, field.name);
      return [
        field.name,
        timeRole === field.timeRole ? field : { ...field, timeRole },
      ];
    }),
  );
  for (const [timeRole, name] of Object.entries(
    EVIDENCE_TIME_ATTRIBUTES[kind],
  )) {
    if (attributes.has(name)) continue;
    const label =
      timeRole === 'deadline'
        ? '截止时间'
        : timeRole === 'start'
          ? '发起时间'
          : '发生时间';
    attributes.set(name, {
      name,
      label,
      meaning:
        timeRole === 'deadline' && deadlineMeaning
          ? deadlineMeaning
          : `该凭证的业务${label}。`,
      valueType: 'timestamp',
      required: true,
      keyData: true,
      timeRole: timeRole as AttributeAST['timeRole'],
    });
  }
  return [...attributes.values()].map((field) =>
    ownFacts &&
    field.name !== 'id' &&
    field.keyData &&
    !field.source &&
    !field.derivedByRuleRef
      ? { ...field, source: { kind: 'fact' as const } }
      : field,
  );
}

export function applySources(
  draft: DomainModelDocument,
  ref: string,
  decisions: z.output<typeof keyDataSources>,
) {
  return Object.entries(decisions ?? {}).flatMap(([attribute, decision]) => [
    ...bindFieldSource(draft, entityIdOf(draft, ref), attribute, decision)
      .createdIds,
  ]);
}
