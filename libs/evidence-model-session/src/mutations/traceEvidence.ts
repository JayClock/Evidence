import { z } from 'zod';
import { analyzeTraceability } from '@evidence/model-core';
import {
  EvidenceStageSchema,
  assertValidDomainModel,
  findAttribute,
  isChannelEvidence,
  isContextEntity,
  isEvidenceEntity,
  referenceConstraintIssues,
  type DomainModelDocument,
} from '@evidence/schema';
import { addAttributeMutator } from './attributeMutations.js';
import { fieldFromCapabilityOutput } from './fieldSource.js';
import { upsertEntities } from './batchEntities.js';
import { upsertRelationships } from './batchRelationships.js';
import { RuleDraftSchema, mutateRules } from './batchRules.js';
import { fail, requireAttribute } from './guards.js';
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
  findEntityByRef,
  resolveEntityInDraft,
} from './resolveRef.js';

export { TraceBoundaryRoleDraftSchema } from './growthDrafts.js';

const SupportingEvidenceDraftSchema = NamedDraftSchema.extend({
  kind: z.enum(['other_evidence', 'rfp', 'proposal']).default('other_evidence'),
  stage: EvidenceStageSchema.optional(),
  responsibleRoleRef: EntityRefSchema.optional().describe(
    '出具支撑凭证的本地当事方角色。缺省继承锚点凭证的责任角色。',
  ),
  attributes,
  keyDataSources,
  tracesTo,
});

const DerivationRuleDraftSchema = RuleDraftSchema.omit({
  type: true,
  kind: true,
  trigger: true,
  counterexamples: true,
}).extend({
  contextRef: EntityRefSchema.optional(),
  resultType: RuleDraftSchema.shape.resultType.optional(),
  target: RuleDraftSchema.shape.target.unwrap().extend({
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
    boundaryRoles: z.array(TraceBoundaryRoleDraftSchema).default([]),
    supportingEvidences: z
      .array(SupportingEvidenceDraftSchema)
      .default([])
      .describe(
        '新建支撑凭证默认挂到锚点；已有明确连接或属于协商轮次时保留显式关系。',
      ),
    tracesTo,
    attributes: attributes.describe('在锚点凭证上补充或更新的字段。'),
    keyDataSources: keyDataSources.describe(
      '锚点凭证的关键数据来源。绑定能力输出时自动补齐凭证到边界角色的引用。',
    ),
    derivationRules: z
      .array(DerivationRuleDraftSchema)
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
          input.derivationRules.length,
      ),
    '请至少声明一项追溯目标、边界角色、支撑凭证、字段、数据来源或派生规则。',
  );

export function traceEvidence(
  draft: DomainModelDocument,
  input: z.output<typeof TraceEvidenceInputSchema>,
) {
  const anchor = resolveEntityInDraft(draft, input.anchorEvidenceRef);
  if (!isEvidenceEntity(anchor))
    fail('entity.shape', `${input.anchorEvidenceRef} 必须是凭证。`);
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
  const supportingIds = upsertEntities(draft, {
    entities: input.supportingEvidences.map((evidence) => ({
      key: evidence.key,
      name: evidence.name,
      label: evidence.label,
      category: 'evidence',
      kind: evidence.kind,
      contextRef: context.id,
      stage:
        evidence.stage ??
        (evidence.kind === 'other_evidence' ? undefined : evidence.kind),
      responsibleRoleRef:
        evidence.responsibleRoleRef ?? anchor.responsibleRoleRef,
      attributes: {
        upsert: evidenceAttributes(evidence.kind, evidence.attributes),
      },
    })),
  }).createdIds;
  createdIds.push(...supportingIds);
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
  for (const id of supportingIds) {
    if (
      references.some(
        ({ sourceRef, targetRef }) =>
          targetRef === id || (sourceRef === id && targetRef === anchor.id),
      )
    )
      continue;
    const evidence = resolveEntityInDraft(draft, id);
    // Negotiation rounds need an explicit direction; never invent a round or a cycle.
    if (isChannelEvidence(anchor) && isChannelEvidence(evidence)) continue;
    const edge = {
      type: 'relationship',
      kind: 'references',
      sourceRef: anchor.id,
      targetRef: id,
    } as const;
    if (
      [
        ...referenceConstraintIssues(
          { ...edge, id, label: '支撑凭证' },
          anchor,
          evidence,
          resolveId,
        ),
      ].length === 0
    )
      inferredEdges.push(edge);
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
  assertValidDomainModel(draft);
  return { createdIds };
}
