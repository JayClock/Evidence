import { z } from 'zod';
import {
  AttributeNameSchema,
  BatchAddEvidenceInputSchema,
  CapabilityOperationSchema,
  CardinalityASTSchema,
  EVIDENCE_TIME_ATTRIBUTES,
  EvidenceStageSchema,
  FulfillmentActionSchema,
  NamedEntitySchema,
  RecordBreachOutcomeInputSyntaxSchema,
  RuleTriggerSchema,
  TerminalRemedyKindSchema,
  TERMINAL_REMEDY_LABELS,
  assertValidDomainModel,
  isFulfillmentRequest,
  isFulfillmentConfirmation,
  type AttributeAST,
  type DomainModelDocument,
  type EvidenceKind,
} from '@evidence/schema';
import {
  AttributeDraftSchema,
  FieldSourceDecisionSchema,
  bindFieldSource,
  upsertEntities,
  type UpsertEntityItemSchema,
} from './batchEntities.js';
import {
  UpsertRelationshipItemSchema,
  upsertRelationships,
} from './batchRelationships.js';
import {
  RuleDraftSchema,
  RuleBindingsDraftSchema,
  RuleTriggerDraftSchema,
  mutateRules,
  resolveRuleBindings,
  resolveRuleTrigger,
} from './batchRules.js';
import {
  assignFulfillmentContextMutator,
  attachRootContract,
  batchAddEvidenceMutator,
  recordBreachOutcomeMutator,
} from './evidenceGrowth.js';
import {
  completionRuleOf,
  linkFulfillmentConfirmationMutator,
  pairFulfillmentMutator,
} from './fulfillmentPairMutations.js';
import { fail, requireContractContext, requirePartyRole } from './guards.js';
import {
  UpdateModelManifestInputSchema,
  updateModelManifest,
} from './manifest.js';
import {
  EntityRefSchema,
  entityIdOf,
  resolveEntityInDraft,
} from './resolveRef.js';
import { nonEmptyText } from '../operators/inputSchemas.js';

const NamedDraftSchema = NamedEntitySchema.partial({ name: true });
const attributes = z.array(AttributeDraftSchema).optional();
const keyDataSources = z
  .record(AttributeNameSchema, FieldSourceDecisionSchema)
  .optional();
const PartyRoleDraftSchema = NamedDraftSchema.extend({
  kind: z.literal('party').optional(),
  participantRef: EntityRefSchema.optional(),
});
const BoundaryRoleDraftSchema = NamedDraftSchema.extend({
  kind: z.enum(['domain', 'third_party', 'context']),
  capabilities: z.array(CapabilityOperationSchema).optional(),
  providerRef: EntityRefSchema.optional(),
});
const RoleDraftSchema = z.union([
  PartyRoleDraftSchema,
  BoundaryRoleDraftSchema,
]);
const ParticipantDraftSchema = NamedDraftSchema.extend({
  kind: z.enum(['party', 'thing']),
  contextRef: EntityRefSchema.optional(),
  attributes,
});
const DomainRuleSchema = RuleDraftSchema.extend({
  contextRef: EntityRefSchema.optional(),
  trigger: RuleTriggerDraftSchema.extend({
    event: RuleTriggerSchema.shape.event.extract(['before_write', 'on_write']),
  }).optional(),
});
export const GrowDomainInputSchema = z.strictObject({
  manifest: UpdateModelManifestInputSchema.optional(),
  context: NamedDraftSchema.extend({
    rootRefs: z.array(EntityRefSchema).optional(),
  }),
  roles: z.array(PartyRoleDraftSchema).default([]),
  participants: z
    .array(ParticipantDraftSchema.omit({ contextRef: true }))
    .min(1),
  relationships: z.array(UpsertRelationshipItemSchema).default([]),
  rules: z.array(DomainRuleSchema).default([]),
});

const EvidenceDraftSchema = NamedDraftSchema.extend({
  responsibleRoleRef: EntityRefSchema.describe(
    '同一上下文的本地当事方角色。请求由主张方负责，确认由合同另一方负责。',
  ),
  stage: EvidenceStageSchema.optional(),
  attributes,
  keyDataSources,
});
const ChannelEvidenceDraftSchema = EvidenceDraftSchema.extend({
  kind: z.enum(['rfp', 'proposal', 'other_evidence']),
  subjectRef: EntityRefSchema.optional(),
  subjectCardinality: CardinalityASTSchema.optional(),
  subjectMatter: z.literal('service').optional(),
  entryPlacement: z
    .enum(['anchored', 'top_level'])
    .optional()
    .describe('仅为此渠道入口凭证覆盖落位默认值。'),
  respondsToRef: EntityRefSchema.optional(),
});
export const GrowContractInputSchema = z.strictObject({
  manifest: UpdateModelManifestInputSchema.optional(),
  domainParticipants: z.array(ParticipantDraftSchema).default([]),
  preContract: NamedDraftSchema.extend({
    roles: z.array(RoleDraftSchema).default([]),
    evidences: z.array(ChannelEvidenceDraftSchema).default([]),
  }).optional(),
  contracts: z
    .array(
      NamedDraftSchema.extend({
        roles: z.array(PartyRoleDraftSchema).length(2),
        subjectMatter: z
          .discriminatedUnion('mode', [
            z.strictObject({ mode: z.literal('reuse'), ref: EntityRefSchema }),
            NamedDraftSchema.extend({
              mode: z.literal('create'),
              contextRef: EntityRefSchema.optional(),
            }),
          ])
          .optional(),
        contractEvidence: NamedDraftSchema.extend({
          attributes,
          keyDataSources,
        }),
        signedFromProposalRef: EntityRefSchema.optional(),
        signingLabel: nonEmptyText.optional(),
        contextRoleRef: EntityRefSchema.optional(),
      }),
    )
    .min(1),
  relationships: z.array(UpsertRelationshipItemSchema).default([]),
});

const FulfillmentEvidenceDraftSchema = EvidenceDraftSchema.extend({
  stage: z.literal('fulfillment').optional(),
  kind: z.enum([
    'fulfillment_request',
    'fulfillment_confirmation',
    'other_evidence',
  ]),
  callbackRoleRefs: z.array(EntityRefSchema).min(1).optional(),
  asyncAcceptance: z.literal(true).optional(),
  fulfillmentAction: FulfillmentActionSchema.optional(),
  deadlineMeaning: nonEmptyText.optional(),
});
const existingPairSchema =
  BatchAddEvidenceInputSchema.shape.fulfillmentPairs.unwrap().element;
const legacyResult = existingPairSchema.shape.result.options;
const EmbeddedPairDraftSchema = z.strictObject({
  request: existingPairSchema.shape.request.extend({
    name: nonEmptyText.optional(),
    responsibleRoleRef: EntityRefSchema,
    attributes,
    keyDataSources,
  }),
  result: z.discriminatedUnion('kind', [
    legacyResult[0].extend({
      name: nonEmptyText.optional(),
      responsibleRoleRef: EntityRefSchema,
      attributes,
      keyDataSources,
      callbackRoleRefs: z.array(EntityRefSchema).min(1).optional(),
      asyncAcceptance: z.literal(true).optional(),
    }),
    legacyResult[1].extend({ roleRef: EntityRefSchema }),
  ]),
});
const CompletionDraftSchema = RuleDraftSchema.pick({
  id: true,
  description: true,
  label: true,
  expression: true,
  bindings: true,
  counterexamples: true,
  notes: true,
}).partial({ bindings: true });
const FulfillmentPairDraftSchema = z.union([
  z.strictObject({
    requestRef: EntityRefSchema,
    confirmationRef: EntityRefSchema,
    completionRule: CompletionDraftSchema.optional(),
  }),
  EmbeddedPairDraftSchema.extend({
    completionRule: CompletionDraftSchema.optional(),
  }),
]);
const outcomes = RecordBreachOutcomeInputSyntaxSchema.shape.outcome.options;
const RemedyRequestDraftSchema = outcomes[0].shape.request.extend({
  name: nonEmptyText.optional(),
  responsibleRoleRef: EntityRefSchema.optional(),
  attributes,
  keyDataSources,
});
const RemedyConfirmationDraftSchema = outcomes[0].shape.confirmation
  .unwrap()
  .extend({
    name: nonEmptyText.optional(),
    responsibleRoleRef: EntityRefSchema.optional(),
    attributes,
    keyDataSources,
    callbackRoleRefs: z.array(EntityRefSchema).min(1).optional(),
  });
const BreachRuleDraftSchema =
  RecordBreachOutcomeInputSyntaxSchema.shape.breachRule.unwrap().extend({
    bindings: RuleBindingsDraftSchema,
    trigger: RuleTriggerDraftSchema,
  });
const BreachOutcomeDraftSchema = z
  .strictObject({
    requestRef: EntityRefSchema,
    condition: nonEmptyText.optional(),
    breachRule: BreachRuleDraftSchema.optional(),
    forkSource: RecordBreachOutcomeInputSyntaxSchema.shape.forkSource,
    outcome: z.discriminatedUnion('kind', [
      z.strictObject({
        kind: z.literal('remedy_pair'),
        remedyRequest: RemedyRequestDraftSchema,
        remedyConfirmation: RemedyConfirmationDraftSchema.optional(),
        completionRule: CompletionDraftSchema.optional(),
      }),
      z.strictObject({
        kind: z.literal('terminal'),
        terminalRemedyKind: TerminalRemedyKindSchema,
        label: nonEmptyText.optional(),
        handoff: outcomes[1].shape.handoff
          .extend({ responsibleRoleRef: EntityRefSchema.optional() })
          .optional(),
      }),
    ]),
  })
  .refine(
    ({ condition, breachRule }) => !!(condition ?? breachRule),
    '请声明经业务确认的违约触发条件或规则。',
  );
export const GrowFulfillmentInputSchema = z
  .strictObject({
    contractContextRef: EntityRefSchema,
    boundaryRoles: z.array(BoundaryRoleDraftSchema).default([]),
    evidences: z.array(FulfillmentEvidenceDraftSchema).default([]),
    fulfillmentPairs: z.array(FulfillmentPairDraftSchema).default([]),
    relationships: z.array(UpsertRelationshipItemSchema).default([]),
    breachOutcomes: z.array(BreachOutcomeDraftSchema).default([]),
    assignRequestRefs: z.array(EntityRefSchema).optional(),
  })
  .refine(
    ({ contractContextRef: _context, ...entries }) =>
      Object.values(entries).some((entry) => entry?.length),
    '请声明至少一个履约对象、关系或违约处置。',
  );

type EntityItem = z.output<typeof UpsertEntityItemSchema>;
type Edge = z.output<typeof UpsertRelationshipItemSchema>;
type RoleDraft = z.output<typeof RoleDraftSchema>;
const one = { min: 1, max: 1 } as const;

function writeRoles(
  draft: DomainModelDocument,
  contextRef: string,
  roles: RoleDraft[],
) {
  const entities: EntityItem[] = [];
  const relationships: Edge[] = [];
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
    const provider =
      'providerRef' in role
        ? role.providerRef
        : 'participantRef' in role
          ? role.participantRef
          : undefined;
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

function participantEntity(
  contextRef: string,
  participant: z.output<typeof ParticipantDraftSchema>,
): EntityItem {
  const { key, name, label, kind, attributes } = participant;
  return {
    category: 'participant',
    key,
    name,
    label,
    kind,
    contextRef,
    ...(attributes?.length && { attributes: { upsert: attributes } }),
  };
}

export function growDomain(
  draft: DomainModelDocument,
  input: z.output<typeof GrowDomainInputSchema>,
) {
  const { context, roles, participants, relationships, rules, manifest } =
    input;
  const createdIds = [
    ...upsertEntities(draft, {
      entities: [
        {
          ...context,
          category: 'context',
          kind: 'domain',
          rootRefs: context.rootRefs ?? [participants[0]!.key],
        },
        ...participants.map((participant) =>
          participantEntity(context.key, participant),
        ),
      ],
    }).createdIds,
  ];
  createdIds.push(...writeRoles(draft, context.key, roles));
  createdIds.push(...upsertRelationships(draft, { relationships }).createdIds);
  createdIds.push(
    ...mutateRules(draft, {
      upsert: rules.map((rule) => {
        if (
          rule.contextRef &&
          entityIdOf(draft, rule.contextRef) !== entityIdOf(draft, context.key)
        )
          fail(
            'rule.context',
            `规则 ${rule.id} 必须属于新建领域 ${context.key}。`,
          );
        return { rule: { ...rule, contextRef: context.key } };
      }),
    }).createdIds,
  );
  if (manifest) updateModelManifest(draft, manifest);
  assertValidDomainModel(draft);
  return { createdIds };
}

function evidenceAttributes(
  kind: EvidenceKind,
  fields: AttributeAST[] | undefined,
  deadlineMeaning?: string,
  ownFacts = false,
) {
  const attributes = new Map(fields?.map((field) => [field.name, field]));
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
    ownFacts && field.keyData && !field.source && !field.derivedByRuleRef
      ? { ...field, source: { kind: 'fact' as const } }
      : field,
  );
}

function sources(decisions: z.output<typeof keyDataSources>) {
  return Object.entries(decisions ?? {}).map(([attribute, decision]) => ({
    attribute,
    decision,
  }));
}

export function growContract(
  draft: DomainModelDocument,
  input: z.output<typeof GrowContractInputSchema>,
) {
  const {
    manifest,
    domainParticipants,
    preContract,
    contracts,
    relationships,
  } = input;
  const createdIds: string[] = [];
  const addEntities = (entities: EntityItem[]) =>
    createdIds.push(...upsertEntities(draft, { entities }).createdIds);
  const edges: Edge[] = [...relationships];
  const subjectDrafts = contracts.flatMap(({ subjectMatter }) =>
    subjectMatter?.mode === 'create'
      ? [{ ...subjectMatter, kind: 'thing' as const }]
      : [],
  );
  const participants = [...domainParticipants, ...subjectDrafts];
  const implicitDomainKey = `${contracts[0]!.key}.domain`;
  const implicitMembers = participants.filter(({ contextRef }) => !contextRef);
  if (implicitMembers.length)
    addEntities([
      {
        key: implicitDomainKey,
        label: `${contracts[0]!.label}的基础资料`,
        category: 'context',
        kind: 'domain',
        rootRefs: implicitMembers.map(({ key }) => key),
      },
      ...implicitMembers.map((participant) =>
        participantEntity(implicitDomainKey, participant),
      ),
    ]);
  addEntities(
    participants
      .filter(({ contextRef }) => contextRef)
      .map((participant) =>
        participantEntity(participant.contextRef!, participant),
      ),
  );
  const subjects = new Set<string>();
  for (const contract of contracts) {
    const {
      key,
      name,
      label,
      roles,
      subjectMatter,
      contractEvidence,
      signedFromProposalRef,
      signingLabel,
      contextRoleRef,
    } = contract;
    addEntities([{ key, name, label, category: 'context', kind: 'contract' }]);
    createdIds.push(...writeRoles(draft, key, roles));
    addEntities([
      {
        key: contractEvidence.key,
        name: contractEvidence.name,
        label: contractEvidence.label,
        category: 'evidence',
        kind: 'contract',
        contextRef: key,
        roleRefs: roles.map(({ key }) => key),
        attributes: {
          upsert: evidenceAttributes(
            'contract',
            contractEvidence.attributes,
            undefined,
            true,
          ),
        },
      },
      { ref: key, rootRefs: [contractEvidence.key] },
    ]);
    const subject =
      subjectMatter?.mode === 'create' ? subjectMatter.key : subjectMatter?.ref;
    if (subject) {
      const thing = resolveEntityInDraft(draft, subject, 'thing');
      subjects.add(thing.id);
      edges.push({
        kind: 'references',
        sourceRef: contractEvidence.key,
        targetRef: thing.id,
        targetCardinality: one,
        label: '合同标的',
      });
    }
    if (signedFromProposalRef)
      edges.push({
        kind: 'signs',
        sourceRef: signedFromProposalRef,
        targetRef: contractEvidence.key,
        label: signingLabel,
      });
    if (contextRoleRef)
      edges.push({
        kind: 'plays_role',
        sourceRef: key,
        targetRef: contextRoleRef,
        label: `${label}扮演上下文角色`,
      });
  }
  if (preContract) {
    addEntities([
      {
        key: preContract.key,
        name: preContract.name,
        label: preContract.label,
        category: 'context',
        kind: 'pre_contract',
      },
    ]);
    createdIds.push(...writeRoles(draft, preContract.key, preContract.roles));
    if (!subjects.size)
      for (const participant of participants.filter(
        ({ kind }) => kind === 'thing',
      ))
        subjects.add(entityIdOf(draft, participant.key));
    const entries: EntityItem[] = [];
    for (const evidence of preContract.evidences) {
      const {
        key,
        name,
        label,
        kind,
        responsibleRoleRef,
        respondsToRef,
        entryPlacement,
        subjectMatter,
      } = evidence;
      const isChannel = kind !== 'other_evidence';
      const subjectRef =
        evidence.subjectRef ??
        (isChannel && !respondsToRef && !subjectMatter && subjects.size === 1
          ? [...subjects][0]
          : undefined);
      const serviceEntry =
        isChannel &&
        !respondsToRef &&
        !subjectRef &&
        (subjectMatter === 'service' || subjects.size === 0);
      entries.push({
        key,
        name,
        label,
        category: 'evidence',
        kind,
        contextRef: preContract.key,
        stage: evidence.stage ?? (isChannel ? kind : undefined),
        responsibleRoleRef,
        entryPlacement:
          entryPlacement ?? (serviceEntry ? 'top_level' : undefined),
        subjectMatter: subjectMatter ?? (serviceEntry ? 'service' : undefined),
        attributes: { upsert: evidenceAttributes(kind, evidence.attributes) },
      });
      if (subjectRef)
        edges.push({
          kind: 'references',
          sourceRef: key,
          targetRef: subjectRef,
          label: '渠道标的',
          targetCardinality: evidence.subjectCardinality ?? one,
        });
      if (respondsToRef)
        edges.unshift({
          kind: 'references',
          sourceRef: key,
          targetRef: respondsToRef,
          label: '回应前序协商',
        });
    }
    addEntities(entries);
  }
  createdIds.push(
    ...upsertRelationships(draft, { relationships: edges }).createdIds,
  );
  const allEvidence = [
    ...contracts.map(({ contractEvidence }) => contractEvidence),
    ...(preContract?.evidences ?? []),
  ];
  for (const evidence of allEvidence)
    createdIds.push(
      ...applySources(draft, evidence.key, evidence.keyDataSources),
    );
  if (manifest) updateModelManifest(draft, manifest);
  assertValidDomainModel(draft);
  return { createdIds };
}

function applySources(
  draft: DomainModelDocument,
  ref: string,
  keyDataSources: z.output<typeof EvidenceDraftSchema>['keyDataSources'],
) {
  return sources(keyDataSources).flatMap(({ attribute, decision }) => [
    ...bindFieldSource(draft, entityIdOf(draft, ref), attribute, decision)
      .createdIds,
  ]);
}

function pair(
  draft: DomainModelDocument,
  contextRef: string,
  requestRef: string,
  confirmationRef: string,
  completionRule?: z.output<typeof CompletionDraftSchema>,
) {
  const request = resolveEntityInDraft(draft, requestRef);
  const confirmation = resolveEntityInDraft(draft, confirmationRef);
  if (
    !isFulfillmentRequest(request) ||
    !isFulfillmentConfirmation(confirmation) ||
    request.contextRef !== contextRef ||
    confirmation.contextRef !== contextRef
  )
    fail(
      'context.responsibility',
      `履约对 ${requestRef} / ${confirmationRef} 必须属于同一合同。`,
    );
  if (
    !request.responsibleRoleRef ||
    !confirmation.responsibleRoleRef ||
    request.responsibleRoleRef === confirmation.responsibleRoleRef
  )
    fail(
      'relationship.fulfillment.sameResponsibleRole',
      `履约请求 ${requestRef} 和确认 ${confirmationRef} 必须由合同双方分别负责。`,
    );
  requirePartyRole(draft, request.responsibleRoleRef);
  requirePartyRole(draft, confirmation.responsibleRoleRef);
  if (completionRule) {
    linkFulfillmentConfirmationMutator(draft, request, confirmation);
    const { bindings, ...rule } = completionRule;
    return mutateRules(draft, {
      upsert: [
        {
          rule: {
            ...rule,
            type: 'rule',
            kind: 'completion',
            contextRef,
            resultType: 'bool',
            trigger: {
              event: 'on_emit',
              subjectRef: confirmation.id,
              requestRef: request.id,
            },
            bindings: bindings ?? {
              request: { ref: request.id },
              confirmations: { ref: confirmation.id, cardinality: 'many' },
            },
          },
        },
      ],
    }).createdIds;
  }
  if (completionRuleOf(draft, request.id)) {
    linkFulfillmentConfirmationMutator(draft, request, confirmation);
    return [];
  }
  return [
    pairFulfillmentMutator(draft, {
      requestRef: request.id,
      confirmationRef: confirmation.id,
    }).rule.id,
  ];
}

export function growFulfillment(
  draft: DomainModelDocument,
  input: z.output<typeof GrowFulfillmentInputSchema>,
) {
  const {
    boundaryRoles,
    evidences,
    fulfillmentPairs,
    relationships,
    breachOutcomes,
    assignRequestRefs,
  } = input;
  const contextRef = entityIdOf(draft, input.contractContextRef);
  requireContractContext(draft, contextRef);
  const createdIds = writeRoles(draft, contextRef, boundaryRoles);
  for (const ref of assignRequestRefs ?? [])
    assignFulfillmentContextMutator(draft, {
      requestRef: entityIdOf(draft, ref),
      contextRef,
    });
  createdIds.push(
    ...upsertEntities(draft, {
      entities: evidences.map(
        ({
          key,
          name,
          label,
          kind,
          responsibleRoleRef,
          callbackRoleRefs,
          asyncAcceptance,
          fulfillmentAction,
          attributes,
          deadlineMeaning,
        }) => ({
          key,
          name,
          label,
          kind,
          category: 'evidence',
          stage: 'fulfillment',
          contextRef,
          responsibleRoleRef,
          callbackRoleRefs,
          asyncAcceptance,
          fulfillmentAction,
          attributes: {
            upsert: evidenceAttributes(kind, attributes, deadlineMeaning),
          },
        }),
      ),
    }).createdIds,
  );
  for (const evidence of evidences) {
    const entity = resolveEntityInDraft(draft, evidence.key);
    if (isFulfillmentRequest(entity)) attachRootContract(draft, entity);
  }
  const sourceUpdates: {
    key: string;
    keyDataSources?: z.output<typeof keyDataSources>;
  }[] = [...evidences];
  for (const item of fulfillmentPairs) {
    if ('requestRef' in item) {
      createdIds.push(
        ...pair(
          draft,
          contextRef,
          item.requestRef,
          item.confirmationRef,
          item.completionRule,
        ),
      );
      continue;
    }
    const { request, result, completionRule } = item;
    const { attributes, keyDataSources, ...requestFields } = request;
    const normalizedRequest = {
      ...requestFields,
      name: request.name ?? request.key,
      responsibleRoleRef: entityIdOf(draft, request.responsibleRoleRef),
    };
    let confirmationKey: string | undefined;
    if (result.kind === 'proof_role') {
      createdIds.push(
        ...batchAddEvidenceMutator(draft, {
          fulfillmentPairs: [
            {
              contextRef,
              request: normalizedRequest,
              result: { ...result, roleRef: entityIdOf(draft, result.roleRef) },
            },
          ],
        }).createdIds,
      );
    } else {
      confirmationKey = result.key;
      createdIds.push(
        ...upsertEntities(draft, {
          entities: [
            {
              ...normalizedRequest,
              category: 'evidence',
              kind: 'fulfillment_request',
              stage: 'fulfillment',
              contextRef,
              attributes: {
                upsert: evidenceAttributes(
                  'fulfillment_request',
                  attributes,
                  request.deadlineMeaning,
                ),
              },
            },
            {
              key: result.key,
              name: result.name,
              label: result.label,
              category: 'evidence',
              kind: 'fulfillment_confirmation',
              stage: 'fulfillment',
              contextRef,
              responsibleRoleRef: result.responsibleRoleRef,
              callbackRoleRefs: result.callbackRoleRefs,
              asyncAcceptance: result.asyncAcceptance,
              attributes: {
                upsert: evidenceAttributes('fulfillment_confirmation', [
                  ...(result.occurrence
                    ? [
                        {
                          ...result.occurrence,
                          name: EVIDENCE_TIME_ATTRIBUTES
                            .fulfillment_confirmation.occurrence,
                          valueType: 'timestamp' as const,
                          required: true,
                          keyData: true,
                          timeRole: 'occurrence' as const,
                          source: { kind: 'fact' as const },
                        },
                      ]
                    : []),
                  ...(result.keyData ?? []).map((field) => ({
                    ...field,
                    keyData: true,
                  })),
                  ...(result.attributes ?? []),
                ]),
              },
            },
          ],
        }).createdIds,
      );
      const obligation = resolveEntityInDraft(draft, request.key);
      if (isFulfillmentRequest(obligation))
        attachRootContract(draft, obligation);
      createdIds.push(
        ...pair(draft, contextRef, request.key, result.key, completionRule),
      );
    }
    if (attributes?.length && !confirmationKey)
      createdIds.push(
        ...upsertEntities(draft, {
          entities: [{ ref: request.key, attributes: { upsert: attributes } }],
        }).createdIds,
      );
    sourceUpdates.push({ key: request.key, keyDataSources });
    if (result.kind === 'confirmation') sourceUpdates.push(result);
  }
  for (const breach of breachOutcomes)
    createdIds.push(...growBreach(draft, contextRef, breach));
  createdIds.push(...upsertRelationships(draft, { relationships }).createdIds);
  for (const evidence of sourceUpdates)
    createdIds.push(
      ...applySources(draft, evidence.key, evidence.keyDataSources),
    );
  assertValidDomainModel(draft);
  return { createdIds };
}

function growBreach(
  draft: DomainModelDocument,
  contextRef: string,
  input: z.output<typeof BreachOutcomeDraftSchema>,
) {
  const { condition, breachRule, outcome, forkSource } = input;
  const request = resolveEntityInDraft(draft, input.requestRef);
  if (!isFulfillmentRequest(request) || request.contextRef !== contextRef)
    fail(
      'context.responsibility',
      `违约请求 ${input.requestRef} 必须属于合同 ${contextRef}。`,
    );
  const roleId = (ref: string | undefined) => ref && entityIdOf(draft, ref);
  const rule = breachRule && {
    ...breachRule,
    bindings: resolveRuleBindings(draft, breachRule.bindings),
    trigger: resolveRuleTrigger(draft, breachRule.trigger),
  };
  const common = {
    requestRef: request.id,
    condition: condition ?? breachRule!.description,
    breachRule: rule,
    forkSource,
  };
  if (outcome.kind === 'terminal') {
    const handoff = outcome.handoff ?? {
      name: outcome.terminalRemedyKind,
      label:
        outcome.label ?? TERMINAL_REMEDY_LABELS[outcome.terminalRemedyKind],
    };
    return recordBreachOutcomeMutator(draft, {
      ...common,
      outcome: {
        kind: 'terminal_escalation',
        remedyKind: outcome.terminalRemedyKind,
        handoff: {
          ...handoff,
          responsibleRoleRef: roleId(handoff.responsibleRoleRef),
        },
      },
    }).createdIds;
  }
  const { remedyRequest, remedyConfirmation, completionRule } = outcome;
  const { attributes, keyDataSources, ...remedy } = remedyRequest;
  const {
    attributes: confirmationAttributes,
    keyDataSources: confirmationSources,
    callbackRoleRefs,
    ...confirmation
  } = remedyConfirmation ?? {};
  const result = recordBreachOutcomeMutator(
    draft,
    {
      ...common,
      outcome: {
        kind: 'compensation_pair',
        request: {
          ...remedy,
          name: remedy.name ?? remedy.key ?? remedy.label,
          responsibleRoleRef: roleId(remedy.responsibleRoleRef),
        },
        confirmation: remedyConfirmation && {
          ...confirmation,
          label: remedyConfirmation.label,
          name:
            remedyConfirmation.name ??
            remedyConfirmation.key ??
            remedyConfirmation.label,
          responsibleRoleRef: roleId(remedyConfirmation.responsibleRoleRef),
        },
      },
    },
    { completion: completionRule === undefined },
  );
  const createdIds = [...result.createdIds];
  if (attributes?.length)
    createdIds.push(
      ...upsertEntities(draft, {
        entities: [
          { ref: result.outcomeRef, attributes: { upsert: attributes } },
        ],
      }).createdIds,
    );
  createdIds.push(...applySources(draft, result.outcomeRef, keyDataSources));
  if (result.confirmationRef) {
    if (confirmationAttributes?.length || callbackRoleRefs?.length)
      createdIds.push(
        ...upsertEntities(draft, {
          entities: [
            {
              ref: result.confirmationRef,
              callbackRoleRefs,
              ...(confirmationAttributes && {
                attributes: { upsert: confirmationAttributes },
              }),
            },
          ],
        }).createdIds,
      );
    createdIds.push(
      ...applySources(draft, result.confirmationRef, confirmationSources),
    );
    if (completionRule)
      createdIds.push(
        ...pair(
          draft,
          contextRef,
          result.outcomeRef,
          result.confirmationRef,
          completionRule,
        ),
      );
  }
  return createdIds;
}
