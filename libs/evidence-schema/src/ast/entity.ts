import { CapabilityOperationSchema } from './capability.js';
import { z } from 'zod';
import {
  AttributeNameSchema,
  DOMAIN_ID_PATTERN,
  DomainIdSchema,
} from './id.js';
import { lifecycleStageOfContext } from './lifecycle.js';
import { ProvenanceSnippetSchema } from './provenance.js';
import { ValueTypeSchema } from './values.js';
import { vocabularyIds, vocabularyLabels } from '../vocabulary.js';

export const ENTITY_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const EntityIdSchema = z.string().length(36).regex(ENTITY_ID_PATTERN);
export const EntityKeySchema = z.string().regex(DOMAIN_ID_PATTERN);
export type EntityId = z.infer<typeof EntityIdSchema>;
export type EntityKey = z.infer<typeof EntityKeySchema>;

/** Business object categories of the pure graph fulfillment model. */
export const ENTITY_CATEGORY_DEFINITIONS = {
  evidence: { label: '凭证' },
  participant: { label: '参与方' },
  role: { label: '角色' },
  context: { label: '上下文' },
} as const satisfies Record<string, { readonly label: string }>;

export type EntityCategory = keyof typeof ENTITY_CATEGORY_DEFINITIONS;

export const ENTITY_CATEGORIES = vocabularyIds(ENTITY_CATEGORY_DEFINITIONS);
export const EvidenceStageSchema = z.enum([
  'rfp',
  'proposal',
  'contract',
  'fulfillment',
]);
export type EvidenceStage = z.infer<typeof EvidenceStageSchema>;

export const TimeRoleSchema = z.enum(['start', 'deadline', 'occurrence']);
export type TimeRole = z.infer<typeof TimeRoleSchema>;

export const EVIDENCE_KIND_DEFINITIONS = {
  rfp: { label: '询价', stage: 'rfp' },
  proposal: { label: '方案', stage: 'proposal' },
  contract: { label: '合同', stage: 'contract' },
  fulfillment_request: { label: '履约请求', stage: 'fulfillment' },
  fulfillment_confirmation: { label: '履约确认', stage: 'fulfillment' },
  other_evidence: { label: '其他凭证' },
} as const satisfies Record<string, { label: string; stage?: EvidenceStage }>;

export type EvidenceKind = keyof typeof EVIDENCE_KIND_DEFINITIONS;
export const EVIDENCE_KINDS = vocabularyIds(EVIDENCE_KIND_DEFINITIONS);
export const EVIDENCE_KIND_LABELS = vocabularyLabels(EVIDENCE_KIND_DEFINITIONS);
export const EvidenceKindSchema = z.enum(
  EVIDENCE_KINDS as unknown as [EvidenceKind, ...EvidenceKind[]],
);

export const PARTICIPANT_KIND_DEFINITIONS = {
  party: { label: '参与方' },
  thing: { label: '业务对象' },
} as const satisfies Record<string, { readonly label: string }>;

export type ParticipantKind = keyof typeof PARTICIPANT_KIND_DEFINITIONS;
export const PARTICIPANT_KINDS = vocabularyIds(PARTICIPANT_KIND_DEFINITIONS);
export const PARTICIPANT_KIND_LABELS = vocabularyLabels(
  PARTICIPANT_KIND_DEFINITIONS,
);
export const ParticipantKindSchema = z.enum(
  PARTICIPANT_KINDS as unknown as [ParticipantKind, ...ParticipantKind[]],
);

export const ROLE_KIND_DEFINITIONS = {
  party: { label: '参与方角色' },
  domain: { label: '领域角色' },
  third_party: { label: '第三方角色' },
  context: { label: '上下文角色' },
  evidence: { label: '凭证角色' },
} as const satisfies Record<string, { readonly label: string }>;

export type RoleKind = keyof typeof ROLE_KIND_DEFINITIONS;
export const ROLE_KINDS = vocabularyIds(ROLE_KIND_DEFINITIONS);
export const ROLE_KIND_LABELS = vocabularyLabels(ROLE_KIND_DEFINITIONS);
export const RoleKindSchema = z.enum(
  ROLE_KINDS as unknown as [RoleKind, ...RoleKind[]],
);

export const CONTEXT_KIND_DEFINITIONS = {
  contract: { label: '合同上下文' },
  pre_contract: { label: '前期上下文' },
  domain: { label: '领域上下文' },
} as const satisfies Record<string, { readonly label: string }>;

export type ContextKind = keyof typeof CONTEXT_KIND_DEFINITIONS;
export const CONTEXT_KINDS = vocabularyIds(CONTEXT_KIND_DEFINITIONS);
export const CONTEXT_KIND_LABELS = vocabularyLabels(CONTEXT_KIND_DEFINITIONS);
export const ContextKindSchema = z.enum(
  CONTEXT_KINDS as unknown as [ContextKind, ...ContextKind[]],
);

const AttributeSourceReferenceSchema = z
  .object({
    kind: z.enum(['contract-term', 'domain-source', 'preceding-evidence']),
    entityRef: EntityIdSchema,
    attribute: AttributeNameSchema,
  })
  .strict();

export const AttributeSourceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.enum(['request-input', 'result-fact']) }).strict(),
  AttributeSourceReferenceSchema,
  z
    .object({
      kind: z.literal('capability-output'),
      roleRef: EntityIdSchema,
      operation: AttributeNameSchema,
      output: AttributeNameSchema,
    })
    .strict(),
]);
export type AttributeSource = z.infer<typeof AttributeSourceSchema>;

export const isAttributeSourceReference = (
  source: unknown,
): source is z.infer<typeof AttributeSourceReferenceSchema> =>
  source !== undefined &&
  AttributeSourceReferenceSchema.safeParse(source).success;

export const AttributeASTSchema = z
  .object({
    name: AttributeNameSchema,
    label: z.string().min(1),
    meaning: z.string().min(1),
    valueType: ValueTypeSchema.optional(),
    timeRole: TimeRoleSchema.optional(),
    required: z.boolean().optional(),
    keyData: z.boolean().optional(),
    derivedByRuleRef: DomainIdSchema.optional(),
    source: AttributeSourceSchema.optional(),
    notes: z.string().min(1).optional(),
  })
  .strict();
export type AttributeAST = z.infer<typeof AttributeASTSchema>;

/** Shared by entity documents and the operators that create them. */
export const NamedEntitySchema = z
  .object({
    key: EntityKeySchema.describe(
      'Model-wide unique business key used for derived routes and file names. Change it through rename_entity.',
    ),
    name: z
      .string()
      .trim()
      .min(1)
      .describe('English business name of the entity.'),
    label: z
      .string()
      .trim()
      .min(1)
      .describe('Chinese business display name of the entity.'),
  })
  .strict();

const EntityBaseSchema = z.object({
  type: z.literal('entity'),
  id: EntityIdSchema,
  ...NamedEntitySchema.shape,
  aliases: z.array(z.string().min(1)).optional(),
  attributes: z.array(AttributeASTSchema).optional(),
  notes: z.string().min(1).optional(),
  sourceSnippet: ProvenanceSnippetSchema.optional(),
});

export const FulfillmentActionSchema = z.string().regex(/\S/u);

/** Evidence objects carry a context and may own responsibility metadata. */
export const EvidenceEntitySchema = EntityBaseSchema.extend({
  category: z.literal('evidence'),
  kind: EvidenceKindSchema,
  stage: EvidenceStageSchema.optional(),
  contextRef: EntityIdSchema.optional(),
  responsibleRoleRef: EntityIdSchema.optional().describe(
    'Party Role in the same Context as this evidence.',
  ),
  /** The obligation requested, independent of the documents that attest to it. */
  fulfillmentAction: FulfillmentActionSchema.optional(),
  /** Explicit delegates for recording this confirmation; they do not own the obligation. */
  callbackRoleRefs: z.array(EntityIdSchema).min(1).optional(),
  /** Accept processing now; record the outcome separately as a confirmation. */
  asyncAcceptance: z.literal(true).optional(),
  roleRefs: z.array(EntityIdSchema).optional(),
  /** Domain participant whose detail URI owns this pre-contract entrance. */
  anchorRef: EntityIdSchema.optional().describe(
    'Domain participant hosting an RFP or a standalone Proposal that does not answer an RFP.',
  ),
}).strict();

export const ParticipantLifecycleSchema = z.enum(['readonly', 'creatable']);
export type ParticipantLifecycle = z.infer<typeof ParticipantLifecycleSchema>;

/** Things require a Domain Context; a Party without one is global. */
export const ParticipantEntitySchema = EntityBaseSchema.extend({
  category: z.literal('participant'),
  kind: ParticipantKindSchema,
  contextRef: EntityIdSchema.optional(),
  lifecycle: ParticipantLifecycleSchema.optional(),
}).strict();

export const RoleEntitySchema = EntityBaseSchema.extend({
  category: z.literal('role'),
  kind: RoleKindSchema,
  capabilities: z.array(CapabilityOperationSchema).min(1).optional(),
  contextRef: EntityIdSchema,
}).strict();

export const ContextEntitySchema = EntityBaseSchema.extend({
  category: z.literal('context'),
  kind: ContextKindSchema,
  rootRefs: z.array(EntityIdSchema).optional(),
}).strict();

/** One discriminated Zod union is the source of every entity AST type. */
export const EntityASTSchema = z.discriminatedUnion('category', [
  EvidenceEntitySchema,
  ParticipantEntitySchema,
  RoleEntitySchema,
  ContextEntitySchema,
]);

/** Typed creation accepts the entity payload but never a caller-provided ID. */
export const EntityCreationSchema = z.discriminatedUnion('category', [
  EvidenceEntitySchema.omit({ id: true }),
  ParticipantEntitySchema.omit({ id: true }),
  RoleEntitySchema.omit({ id: true, capabilities: true }),
  ContextEntitySchema.omit({ id: true }),
]);
export type EntityCreation = z.infer<typeof EntityCreationSchema>;

export type EvidenceEntityAST = z.infer<typeof EvidenceEntitySchema>;
export type ParticipantEntityAST = z.infer<typeof ParticipantEntitySchema>;
export type RoleEntityAST = z.infer<typeof RoleEntitySchema>;
export type ContextEntityAST = z.infer<typeof ContextEntitySchema>;
export type EntityAST = z.infer<typeof EntityASTSchema>;

export const entityKindLabel = (entity: EntityAST): string => {
  switch (entity.category) {
    case 'evidence':
      return EVIDENCE_KIND_LABELS[entity.kind];
    case 'participant':
      return PARTICIPANT_KIND_LABELS[entity.kind];
    case 'role':
      return ROLE_KIND_LABELS[entity.kind];
    case 'context':
      return CONTEXT_KIND_LABELS[entity.kind];
  }
};

export function evidenceStageOf(
  entity: EvidenceEntityAST,
  context?: ContextEntityAST,
  options?: {
    readonly contextMembers?: readonly EntityAST[];
    readonly referencedStages?: readonly EvidenceStage[];
  },
): EvidenceStage | undefined {
  if (entity.kind !== 'other_evidence')
    return EVIDENCE_KIND_DEFINITIONS[entity.kind].stage;
  if (entity.stage !== undefined || context === undefined) return entity.stage;
  if (context.kind !== 'pre_contract') return 'fulfillment';

  if (options?.referencedStages?.includes('proposal')) return 'proposal';
  if (options?.referencedStages?.includes('rfp')) return 'rfp';
  return lifecycleStageOfContext(context, options?.contextMembers);
}

export const timeAttributeOf = (
  entity: Pick<EntityAST, 'attributes'>,
  role: TimeRole,
): AttributeAST | undefined =>
  entity.attributes?.find((attribute) => attribute.timeRole === role);

const intervalTimeAttributes = {
  start: 'started_at',
  deadline: 'expired_at',
} as const;

export const EVIDENCE_TIME_ATTRIBUTES = {
  rfp: intervalTimeAttributes,
  proposal: intervalTimeAttributes,
  fulfillment_request: intervalTimeAttributes,
  contract: { occurrence: 'signed_at' },
  fulfillment_confirmation: { occurrence: 'confirmed_at' },
  other_evidence: { occurrence: 'created_at' },
} as const satisfies Record<EvidenceKind, Partial<Record<TimeRole, string>>>;

export const evidenceTimeRolesOf = (
  entity: Pick<EvidenceEntityAST, 'kind'>,
): readonly TimeRole[] =>
  Object.keys(EVIDENCE_TIME_ATTRIBUTES[entity.kind]) as TimeRole[];

export const canonicalTimeAttributeName = (
  kind: EvidenceKind,
  role: TimeRole,
): string | undefined => {
  const attributes: Partial<Record<TimeRole, string>> =
    EVIDENCE_TIME_ATTRIBUTES[kind];
  return attributes[role];
};

export const canonicalTimeRoleForName = (
  kind: EvidenceKind,
  name: string,
): TimeRole | undefined =>
  evidenceTimeRolesOf({ kind }).find(
    (role) => canonicalTimeAttributeName(kind, role) === name,
  );

/** Composite `category.kind` signature used by graph and validation checks. */
export type EntitySignature = `${EntityCategory}.${string}`;

export function entitySignature(entity: {
  category: EntityCategory;
  kind: string;
}): EntitySignature {
  return `${entity.category}.${entity.kind}`;
}

export function isEvidenceEntity(
  entity: EntityAST | undefined,
): entity is EvidenceEntityAST {
  return entity?.category === 'evidence';
}

export function isContractEntity(
  entity: EntityAST | undefined,
): entity is EvidenceEntityAST {
  return entity?.category === 'evidence' && entity.kind === 'contract';
}

export function isFulfillmentRequest(
  entity: EntityAST | undefined,
): entity is EvidenceEntityAST {
  return (
    entity?.category === 'evidence' && entity.kind === 'fulfillment_request'
  );
}

export function isFulfillmentConfirmation(
  entity: EntityAST | undefined,
): entity is EvidenceEntityAST {
  return (
    entity?.category === 'evidence' &&
    entity.kind === 'fulfillment_confirmation'
  );
}

export function isEvidenceMoment(
  entity: EntityAST | undefined,
): entity is EvidenceEntityAST & {
  kind: 'contract' | 'fulfillment_confirmation' | 'other_evidence';
} {
  return (
    entity?.category === 'evidence' &&
    evidenceTimeRolesOf(entity).includes('occurrence')
  );
}

export function isRoleEntity(
  entity: EntityAST | undefined,
): entity is RoleEntityAST {
  return entity?.category === 'role';
}

/** A Party Role represents the part a Participant Party plays in a context. */
export function isPartyRole(
  entity: EntityAST | undefined,
): entity is RoleEntityAST & { kind: 'party' } {
  return entity?.category === 'role' && entity.kind === 'party';
}

export function isParticipantEntity(
  entity: EntityAST | undefined,
): entity is ParticipantEntityAST {
  return entity?.category === 'participant';
}

export function isContextEntity(
  entity: EntityAST | undefined,
): entity is ContextEntityAST {
  return entity?.category === 'context';
}

export function isContractContext(
  entity: EntityAST | undefined,
): entity is ContextEntityAST {
  return entity?.category === 'context' && entity.kind === 'contract';
}

/** Locates one attribute by name without normalising the source value. */
export function findAttribute(
  entity: EntityAST | undefined,
  attributeName: string,
): AttributeAST | undefined {
  return entity?.attributes?.find(
    (attribute) => attribute.name === attributeName,
  );
}

export function isCapabilityRole(
  entity: EntityAST | undefined,
): entity is RoleEntityAST & { kind: 'domain' | 'third_party' } {
  return (
    entity?.category === 'role' &&
    (entity.kind === 'domain' || entity.kind === 'third_party')
  );
}
