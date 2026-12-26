import { z } from 'zod';
import {
  analyzeTraceability,
  assertValidDomainModel,
  isChannelEvidence,
  referenceConstraintIssues,
} from '@evidence/model-core';
import {
  CardinalityASTSchema,
  EvidenceStageSchema,
  FulfillmentActionSchema,
  findAttribute,
  isContextEntity,
  isCapabilityRole,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type DomainModelDocument,
  type EvidenceEntityAST,
} from '@evidence/schema';
import { addAttributeMutator } from './attributeMutations.js';
import { fieldFromCapabilityOutput } from './fieldSource.js';
import { upsertEntities } from './batchEntities.js';
import { upsertRelationships } from './batchRelationships.js';
import { DerivationRuleDraftSchema, mutateRules } from './batchRules.js';
import { fail, requireAttribute } from './guards.js';
import { attachRootContract } from './evidenceGrowth.js';
import {
  CompletionDraftSchema,
  linkFulfillmentConfirmationMutator,
  oppositeContractRole,
  writeFulfillmentPair,
} from './fulfillmentPairMutations.js';
import { nonEmptyText } from '../operators/inputSchemas.js';
import {
  NamedDraftSchema,
  ParticipantGrowthDraftSchema,
  TraceBoundaryRoleDraftSchema,
  applySources,
  attributes,
  evidenceAttributes,
  keyDataSources,
  participantEntity,
  participantEdges,
  referenceEdges,
  tracesTo,
  writeRoles,
  type GrowthEdge,
} from './growthDrafts.js';
import {
  EntityRefSchema,
  entityIdOf,
  findEntityByRef,
  resolveEntityInDraft,
} from './resolveRef.js';

const SupportingEvidenceDraftSchema = NamedDraftSchema.extend({
  kind: z
    .enum([
      'other_evidence',
      'rfp',
      'proposal',
      'fulfillment_request',
      'fulfillment_confirmation',
    ])
    .default('other_evidence'),
  anchorRef:
    EntityRefSchema.optional().describe('覆盖批次锚点，可引用同批的新凭证。'),
  stage: EvidenceStageSchema.optional(),
  responsibleRoleRef: EntityRefSchema.optional().describe(
    '本地当事方角色。留存外部回执时省略即沿用锚点角色，禁止填网关或能力角色。从本合同的确认追溯请求时缺省取合同对端角色。',
  ),
  deadlineMeaning: nonEmptyText.optional(),
  fulfillmentAction: FulfillmentActionSchema.optional(),
  asyncAcceptance: z.literal(true).optional(),
  sourceCardinality: CardinalityASTSchema.optional().describe(
    '默认锚点引用的来源基数。确认指向请求时，缺省不限制每笔请求可有多次确认。',
  ),
  targetCardinality: CardinalityASTSchema.optional().describe(
    '默认锚点引用的目标基数。一次确认核销多笔同类请求时设 max: many。',
  ),
  attributes,
  keyDataSources,
  tracesTo,
});

const TraceDerivationRuleDraftSchema = DerivationRuleDraftSchema.omit({
  type: true,
  kind: true,
}).extend({
  contextRef: EntityRefSchema.optional(),
  resultType: DerivationRuleDraftSchema.shape.resultType.optional(),
  target: DerivationRuleDraftSchema.shape.target.extend({
    entityRef:
      EntityRefSchema.optional().describe('派生目标凭证。缺省为锚点凭证。'),
  }),
});

export const TraceEvidenceInputSchema = z
  .strictObject({
    anchorEvidenceRef: EntityRefSchema.describe('需要向上追溯的现有凭证。'),
    contextRef: EntityRefSchema.optional().describe(
      '新增边界角色和支撑凭证的上下文。缺省为锚点凭证的上下文。',
    ),
    domainParticipants: z.array(ParticipantGrowthDraftSchema).default([]),
    boundaryRoles: z
      .array(TraceBoundaryRoleDraftSchema)
      .default([])
      .describe(
        '被凭证引用的 domain、third_party 角色须提供非空 capabilities 及操作输出。仅留存原件且无服务调用时无需创建能力角色。',
      ),
    supportingEvidences: z
      .array(SupportingEvidenceDraftSchema)
      .default([])
      .describe(
        '新建支撑凭证默认挂到锚点；已有明确连接或属于协商轮次时保留显式关系。',
      ),
    tracesTo: tracesTo.describe(
      '从批次锚点指向上游。支撑凭证已有任一显式引用时不再自动挂接；需要锚点引用它时在这里显式列出。',
    ),
    attributes: attributes.describe('在锚点凭证上补充或更新的字段。'),
    keyDataSources: keyDataSources.describe(
      '锚点凭证的关键数据来源。绑定能力输出时自动补齐凭证到边界角色的引用。',
    ),
    completionRules: z
      .array(
        CompletionDraftSchema.extend({
          requestRef: EntityRefSchema,
          confirmationRef:
            EntityRefSchema.optional().describe(
              '触发完成判断的确认。缺省为批次锚点。',
            ),
        }),
      )
      .default([]),
    derivationRules: z
      .array(TraceDerivationRuleDraftSchema)
      .default([])
      .describe(
        '由目标字段触发的派生规则。结果类型缺省继承目标字段的数据类型。',
      ),
  })
  .refine(
    (input) =>
      Boolean(
        input.domainParticipants.length ||
          input.boundaryRoles.length ||
          input.supportingEvidences.length ||
          input.tracesTo.length ||
          input.attributes?.length ||
          Object.keys(input.keyDataSources ?? {}).length ||
          input.derivationRules.length ||
          input.completionRules.length,
      ),
    '请至少声明一项追溯目标、边界角色、支撑凭证、字段、数据来源、完成规则或派生规则。',
  );

type SupportingEvidenceDraft = z.output<typeof SupportingEvidenceDraftSchema>;
type SupportingPlacement = Pick<
  EvidenceEntityAST,
  'kind' | 'contextRef' | 'responsibleRoleRef'
>;

function requireEvidenceAnchor(draft: DomainModelDocument, ref: string) {
  const entity = resolveEntityInDraft(draft, ref);
  if (!isEvidenceEntity(entity)) fail('entity.shape', `${ref} 必须是凭证。`);
  return entity;
}

function supportingPlacements(
  draft: DomainModelDocument,
  input: z.output<typeof TraceEvidenceInputSchema>,
  contextId: string,
) {
  const pending = new Map(
    input.supportingEvidences.map((item) => [item.key, item]),
  );
  const resolved = new Map<string, SupportingPlacement>();
  const visiting = new Set<string>();
  const placementOf = (item: SupportingEvidenceDraft): SupportingPlacement => {
    const previous = resolved.get(item.key);
    if (previous) return previous;
    if (visiting.has(item.key))
      fail('relationship.endpoint', `支撑凭证的锚点不能成环：${item.key}。`);
    visiting.add(item.key);
    const anchorRef = item.anchorRef ?? input.anchorEvidenceRef;
    const newAnchor = pending.get(anchorRef);
    const anchor = newAnchor
      ? placementOf(newAnchor)
      : requireEvidenceAnchor(draft, anchorRef);
    const contextRef = input.contextRef
      ? contextId
      : (anchor.contextRef ?? contextId);
    const anchorRole = anchor.responsibleRoleRef;
    if (
      item.responsibleRoleRef &&
      isCapabilityRole(findEntityByRef(draft, item.responsibleRoleRef))
    )
      fail(
        'operator.rejected',
        item.key +
          ' 的 responsibleRoleRef 须为本地当事方。若由锚点负责留存，省略该字段。将 ' +
          item.responsibleRoleRef +
          ' 绑定到 capability-output.roleRef，并在能力角色上声明对应的操作和输出。',
      );
    const roleRef =
      item.responsibleRoleRef ??
      (item.kind === 'fulfillment_request' &&
      anchor.kind === 'fulfillment_confirmation' &&
      anchor.contextRef === contextRef &&
      anchorRole
        ? oppositeContractRole(draft, contextRef, entityIdOf(draft, anchorRole))
        : anchorRole);
    const placement = {
      kind: item.kind,
      contextRef,
      responsibleRoleRef: roleRef,
    };
    resolved.set(item.key, placement);
    visiting.delete(item.key);
    return placement;
  };
  return placementOf;
}

export function traceEvidence(
  draft: DomainModelDocument,
  input: z.output<typeof TraceEvidenceInputSchema>,
) {
  const anchor = requireEvidenceAnchor(draft, input.anchorEvidenceRef);
  const context = resolveEntityInDraft(
    draft,
    input.contextRef ?? anchor.contextRef,
  );
  if (!isContextEntity(context))
    fail('context.notFound', `${context.key} 必须是上下文。`);

  const existingTraceErrors = input.derivationRules.length
    ? new Set(analyzeTraceability(draft).errors)
    : undefined;

  const implicitKey = `${context.key}.domain`;
  const implicit = input.domainParticipants.some(
    ({ contextRef }) => !contextRef,
  );
  const existingDomain = implicit
    ? findEntityByRef(draft, implicitKey)
    : undefined;
  if (
    existingDomain &&
    (existingDomain.category !== 'context' || existingDomain.kind !== 'domain')
  )
    fail('entity.shape', `${implicitKey} 必须是领域上下文。`);
  const createdIds = [
    ...upsertEntities(draft, {
      entities: [
        ...(implicit && !existingDomain
          ? [
              {
                key: implicitKey,
                category: 'context' as const,
                kind: 'domain' as const,
                label: `${context.label}的基础资料`,
              },
            ]
          : []),
        ...input.domainParticipants.map((participant) =>
          participantEntity(participant.contextRef ?? implicitKey, participant),
        ),
      ],
    }).createdIds,
  ];
  const rootsByDomain = Map.groupBy(
    input.domainParticipants.filter(
      (member) => member.kind === 'party' || !member.tracesTo.length,
    ),
    (member) =>
      resolveEntityInDraft(draft, member.contextRef ?? implicitKey, 'domain')
        .id,
  );
  for (const [ref, members] of rootsByDomain) {
    const domain = resolveEntityInDraft(draft, ref);
    if (domain.category !== 'context')
      fail('entity.shape', `${domain.key} 必须是领域上下文。`);
    upsertEntities(draft, {
      entities: [
        {
          ref,
          rootRefs: [
            ...(domain.rootRefs ?? []),
            ...members.map(({ key }) => key),
          ],
        },
      ],
    });
  }
  createdIds.push(...writeRoles(draft, context.id, input.boundaryRoles));
  const placementOf = supportingPlacements(draft, input, context.id);
  createdIds.push(
    ...upsertEntities(draft, {
      entities: input.supportingEvidences.map((evidence) => ({
        key: evidence.key,
        name: evidence.name,
        label: evidence.label,
        category: 'evidence',
        ...placementOf(evidence),
        stage:
          evidence.stage ??
          (evidence.kind === 'fulfillment_request' ||
          evidence.kind === 'fulfillment_confirmation'
            ? 'fulfillment'
            : evidence.kind === 'other_evidence'
              ? undefined
              : evidence.kind),
        fulfillmentAction: evidence.fulfillmentAction,
        asyncAcceptance: evidence.asyncAcceptance,
        attributes: {
          upsert: evidenceAttributes(
            evidence.kind,
            evidence.attributes,
            evidence.deadlineMeaning,
          ),
        },
      })),
    }).createdIds,
  );
  if (input.attributes?.length)
    upsertEntities(draft, {
      entities: [{ ref: anchor.id, attributes: { upsert: input.attributes } }],
    });

  createdIds.push(
    ...upsertRelationships(draft, {
      relationships: [
        ...referenceEdges(anchor.id, input.tracesTo),
        ...input.supportingEvidences.flatMap(({ key, tracesTo }) =>
          referenceEdges(key, tracesTo),
        ),
        ...participantEdges(input.domainParticipants),
      ],
    }).createdIds,
  );

  const sourceUpdates = [
    ...input.supportingEvidences,
    {
      key: anchor.key,
      attributes: input.attributes,
      keyDataSources: input.keyDataSources,
    },
  ];
  const inferredEdges: GrowthEdge[] = [];
  const references = draft.relationships.filter(
    ({ kind }) => kind === 'references',
  );
  const resolveId = (id: string) =>
    draft.entities.find((entity) => entity.id === id);
  const explicitlyLinked = new Set(
    references.flatMap(({ sourceRef, targetRef }) => [sourceRef, targetRef]),
  );
  for (const item of input.supportingEvidences) {
    const evidence = resolveEntityInDraft(draft, item.key);
    const upstreamAnchor = item.anchorRef
      ? resolveEntityInDraft(draft, item.anchorRef)
      : anchor;
    const cardinalities = {
      sourceCardinality: item.sourceCardinality,
      targetCardinality: item.targetCardinality,
    };
    if (!explicitlyLinked.has(evidence.id)) {
      if (
        isFulfillmentConfirmation(upstreamAnchor) &&
        isFulfillmentRequest(evidence)
      ) {
        const edge = linkFulfillmentConfirmationMutator(
          draft,
          evidence,
          upstreamAnchor,
          cardinalities,
        );
        if (edge) createdIds.push(edge.id);
      } else if (
        !(isChannelEvidence(upstreamAnchor) && isChannelEvidence(evidence))
      ) {
        // Negotiation rounds need an explicit direction; never invent a round or a cycle.
        const edge = {
          type: 'relationship',
          kind: 'references',
          sourceRef: upstreamAnchor.id,
          targetRef: evidence.id,
          ...cardinalities,
        } as const;
        if (
          [
            ...referenceConstraintIssues(
              { ...edge, id: evidence.id, label: '支撑凭证' },
              upstreamAnchor,
              evidence,
              resolveId,
            ),
          ].length === 0
        )
          inferredEdges.push(edge);
      }
    }
    if (isFulfillmentRequest(evidence)) attachRootContract(draft, evidence);
  }
  for (const { key, attributes, keyDataSources = {} } of sourceUpdates) {
    const evidence = resolveEntityInDraft(draft, key);
    const targets = new Set(
      references
        .filter(({ sourceRef }) => sourceRef === evidence.id)
        .map(({ targetRef }) => targetRef),
    );
    const sources = [
      ...(attributes
        ?.filter(({ name }) => !Object.hasOwn(keyDataSources, name))
        .map(({ source }) => source) ?? []),
      ...Object.values(keyDataSources).map((decision) =>
        decision.kind === 'direct' ? decision.source : undefined,
      ),
    ];
    for (const source of sources) {
      if (source?.kind !== 'capability-output') continue;
      const targetRef = resolveEntityInDraft(draft, source.roleRef).id;
      if (targets.has(targetRef)) continue;
      targets.add(targetRef);
      inferredEdges.push({
        kind: 'references',
        sourceRef: evidence.id,
        targetRef,
      });
    }
  }
  createdIds.push(
    ...upsertRelationships(draft, { relationships: inferredEdges }).createdIds,
  );

  if (input.derivationRules.length) {
    // CEL needs the shape of capability outputs before sources are bound.
    for (const { key, keyDataSources } of sourceUpdates) {
      const evidence = resolveEntityInDraft(draft, key);
      for (const [attribute, decision] of Object.entries(
        keyDataSources ?? {},
      )) {
        if (findAttribute(evidence, attribute)) continue;
        const field = fieldFromCapabilityOutput(draft, attribute, decision);
        if (field) addAttributeMutator(draft, evidence.id, field);
      }
    }
  }

  createdIds.push(
    ...mutateRules(draft, {
      upsert: input.derivationRules.map((rule) => {
        const target = resolveEntityInDraft(
          draft,
          rule.target.entityRef ?? anchor.id,
        );
        const field = requireAttribute(target, rule.target.attribute);
        return {
          rule: {
            ...rule,
            type: 'rule',
            kind: 'derivation',
            contextRef:
              rule.contextRef ??
              (isEvidenceEntity(target) ? target.contextRef : context.id),
            target: { entityRef: target.id, attribute: field.name },
            resultType: rule.resultType ?? field.valueType,
          },
        };
      }),
    }).createdIds,
  );

  for (const { key, keyDataSources } of sourceUpdates)
    createdIds.push(...applySources(draft, key, keyDataSources));
  if (existingTraceErrors) {
    const errors = analyzeTraceability(draft).errors.filter(
      (error) => !existingTraceErrors.has(error),
    );
    if (errors.length)
      fail('derivation.lineage', '派生公式未通过字段来源校验。', errors);
  }
  for (const {
    requestRef,
    confirmationRef,
    ...completionRule
  } of input.completionRules)
    createdIds.push(
      ...writeFulfillmentPair(draft, {
        requestRef,
        confirmationRef: confirmationRef ?? anchor.id,
        completionRule,
      }),
    );
  assertValidDomainModel(draft);
  return { createdIds };
}
