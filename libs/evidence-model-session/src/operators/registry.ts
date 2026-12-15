import {
  GrowDomainInputSchema,
  GrowContractInputSchema,
  GrowFulfillmentInputSchema,
  growDomain,
  growContract,
  growFulfillment,
} from '../mutations/growthOperators.js';
import {
  UpdateModelManifestInputSchema,
  updateModelManifest,
} from '../mutations/manifest.js';
import { EntityRefSchema, entityIdOf } from '../mutations/resolveRef.js';
import {
  UpsertEntitiesInputSchema,
  upsertEntities,
  summarizeEntities,
} from '../mutations/batchEntities.js';
import {
  UpsertRelationshipsInputSchema,
  DeleteRelationshipsInputSchema,
  upsertRelationships,
  deleteRelationships,
} from '../mutations/batchRelationships.js';
import {
  UpsertStoriesInputSchema,
  DeleteStoriesInputSchema,
  upsertStories,
  deleteStories,
} from '../mutations/batchStories.js';
import {
  MutateRulesInputSchema,
  mutateRules,
} from '../mutations/batchRules.js';
import {
  renameUbiquitousTerm,
  RenameUbiquitousTermInputSchema,
} from './renameUbiquitousTerm.js';
import {
  applySubgraphHardening,
  HardenSubgraphInputSchema,
} from '../session/backgroundHardeningQueue.js';
import {
  recordAssumptions,
  resolveAssumptions,
  reviewDispute,
  upsertDisputePlaybacks,
} from '../mutations/storyReviewMutations.js';
import {
  upsertDomainStory,
  deleteDomainStory,
} from '../mutations/domainStoryMutations.js';
import { z } from 'zod';
import { nonEmptyText, renameEntityInput } from './inputSchemas.js';
import {
  AssumptionResolutionSchema,
  AssumptionSchema,
  DisputePlaybackSchema,
  VariationKindSchema,
  AttributeASTSchema,
  AttributeNameSchema,
  RuleASTSchema,
  RuleASTSyntaxSchema,
  AssignFulfillmentContextInputSchema,
  BatchAddEvidenceInputSchema,
  BindKeyDataSourceInputSchema,
  BindPartyRoleInputSchema,
  CardinalityASTSchema,
  CapabilityOperationSchema,
  DomainIdSchema,
  EntityIdSchema,
  EntityKeySchema,
  EntityCreationSchema,
  isFulfillmentRequest,
  EvidenceStageSchema,
  FulfillmentActionSchema,
  NamedEntitySchema,
  RelationshipFlowKindSchema,
  TerminalRemedyKindSchema,
  DomainStoryASTSchema,
  DomainStoryASTSyntaxSchema,
  DomainJourneyASTSchema,
  AggregateStorySchema,
  ReadStorySchema,
  assertValidDomainModel,
  IdentifySubjectMatterInputSchema,
  LinkChannelResponseInputSchema,
  RecordBreachOutcomeInputSyntaxSchema,
  RoleifyConfirmationIntentSchema,
  SplitEvidenceToPairInputSchema,
  StoryForkAnchorSchema,
  StoryStepASTSchema,
  StoryStepIdSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  createRuleMutator,
  updateRuleMutator,
  deleteRuleMutator,
} from '../mutations/ruleMutations.js';
import {
  addAttributeMutator,
  updateAttributeMutator,
  removeAttributeMutator,
} from '../mutations/attributeMutations.js';
import type { Draft } from 'immer';
import {
  bindBoundaryRoleMutator,
  bindPartyRoleMutator,
  identifySubjectMatterMutator,
  linkChannelResponseMutator,
  rebindResponsibleRoleMutator,
} from '../mutations/businessBindings.js';
import {
  allocateEntityIdentities,
  createEntityMutator,
  deleteEntitiesMutator,
  renameEntityMutator,
  replaceContextRootsMutator,
  updateEntityMutator,
} from '../mutations/entityMutations.js';
import {
  assignFulfillmentContextMutator,
  batchAddEvidenceMutator,
  recordBreachOutcomeMutator,
  splitEvidenceToPairMutator,
} from '../mutations/evidenceGrowth.js';
import {
  defineRoleCapabilityMutator,
  removeRoleCapabilityMutator,
} from '../mutations/capabilityMutations.js';
import { bindKeyDataSourceMutator } from '../mutations/fieldSource.js';
import { fail, requireEntity } from '../mutations/guards.js';
import {
  createContractContextOperator,
  expandContextRoleOperator,
  roleifyConfirmationMutator,
  type OperatorResult,
} from '../mutations/operators.js';
import {
  createTypedRelationshipMutator,
  deleteRelationshipMutator,
  linkCrossContextEvidenceMutator,
  renameRelationshipMutator,
  setRelationshipFlowMutator,
  updateRelationshipCardinalityMutator,
} from '../mutations/relationshipMutations.js';
import {
  createStory,
  deleteStory,
  forkStory,
  removeStoryStep,
  reorderStorySteps,
  replaceStory,
  upsertStoryStep,
  upsertJourney,
  deleteJourney,
} from '../mutations/storyMutations.js';

export interface ModelOperatorDefinition<
  TName extends string = string,
  TSchema extends z.ZodType = z.ZodType,
  TResult extends OperatorResult = OperatorResult,
> {
  readonly name: TName;
  readonly label: string;
  readonly description: string;
  readonly inputSchema: TSchema;
  readonly apply: (
    draft: Draft<DomainModelDocument>,
    input: z.output<TSchema>,
  ) => TResult;
  readonly summarize?: (input: z.output<TSchema>, result: TResult) => string;
}

function defineModelOperator<
  TName extends string,
  TSchema extends z.ZodObject,
  TResult extends OperatorResult,
>(definition: ModelOperatorDefinition<TName, TSchema, TResult>) {
  return Object.freeze(definition);
}

const noCreatedIds: OperatorResult = { createdIds: [] };
const storyInput = z.object({ story: DomainStoryASTSchema }).strict();
const storyIdInput = z.object({ storyId: DomainIdSchema }).strict();

const insertionIndex = z.number().int().nonnegative().optional();
const attributeInput = z
  .object({ entityId: EntityIdSchema, attributeName: AttributeNameSchema })
  .strict();
const ruleIdInput = z.object({ ruleId: DomainIdSchema }).strict();
const rulePatch = RuleASTSyntaxSchema.omit({
  id: true,
  type: true,
  kind: true,
  contextRef: true,
  target: true,
}).partial();

const entityMetadata = {
  aliases: z.array(z.string().min(1)).nullish(),
  notes: z.string().min(1).nullish(),
};
const entityPatch = z
  .strictObject({
    ...entityMetadata,
    contextRef: EntityIdSchema.nullish(),
    stage: EvidenceStageSchema.nullish(),
    entryPlacement: z.enum(['anchored', 'top_level']).nullish(),
    subjectMatter: z.literal('service').nullish(),
    responsibleRoleRef: EntityIdSchema.nullish(),
    roleRefs: z.array(EntityIdSchema).nullish(),
    callbackRoleRefs: z.array(EntityIdSchema).min(1).nullish(),
    asyncAcceptance: z.literal(true).nullish(),
    fulfillmentAction: FulfillmentActionSchema.nullish(),
  })
  .refine(
    (patch) => Object.values(patch).some((value) => value !== undefined),
    '请至少选择一个待更新字段。',
  );

const definitions = [
  defineModelOperator({
    name: 'grow_domain',
    label: '领域生长',
    description:
      '在一个事务中长出自研领域、聚合根、当地角色、聚合关系及写入规则。使用业务 key 引用同批对象。',
    inputSchema: GrowDomainInputSchema,
    apply: growDomain,
    summarize: ({ context }) => `领域生长「${context.label}」`,
  }),
  defineModelOperator({
    name: 'grow_contract',
    label: '合同生长',
    description:
      '在一个事务中长出签前渠道、当事方、合同条款、标的与签约。服务入口默认独立，单一标的入口默认嵌套。',
    inputSchema: GrowContractInputSchema,
    apply: growContract,
    summarize: ({ contracts }) =>
      contracts.length === 1
        ? `合同生长「${contracts[0]?.label}」`
        : `合同生长（${contracts.length} 份合同）`,
  }),
  defineModelOperator({
    name: 'grow_fulfillment',
    label: '履约生长',
    description:
      '在既有合同下长出请求、确认、支撑凭证、边界角色、跨凭证流向和违约救济。一次提交同一履约阶段的真实业务决定。',
    inputSchema: GrowFulfillmentInputSchema,
    apply: growFulfillment,
    summarize: ({ fulfillmentPairs, breachOutcomes }) =>
      `履约生长（${fulfillmentPairs.length} 组履约对 + ${breachOutcomes.length} 项违约处置）`,
  }),
  defineModelOperator({
    name: 'upsert_entities',
    label: '保存业务对象',
    description:
      '批量创建或修改业务对象、属性、来源、能力和根对象。所有实体引用可用 key 或 UUID。',
    inputSchema: UpsertEntitiesInputSchema,
    apply: upsertEntities,
    summarize: summarizeEntities,
  }),
  defineModelOperator({
    name: 'upsert_relationships',
    label: '保存业务关系',
    description:
      '按关系 ID 或关系类型及两端实体引用批量创建或更新。基数传 null 可清除。',
    inputSchema: UpsertRelationshipsInputSchema,
    apply: upsertRelationships,
    summarize: ({ relationships }) =>
      relationships.length > 1
        ? `保存 ${relationships.length} 条关系`
        : relationships[0]?.label
          ? `保存关系「${relationships[0].label}」`
          : '调整关系',
  }),
  defineModelOperator({
    name: 'delete_relationships',
    label: '删除关系',
    description: '按 ID 批量删除关系，保留两端对象。',
    inputSchema: DeleteRelationshipsInputSchema,
    apply: deleteRelationships,
    summarize: ({ relationshipIds }) =>
      relationshipIds.length === 1
        ? '删除关系'
        : `删除 ${relationshipIds.length} 条关系`,
  }),
  defineModelOperator({
    name: 'upsert_stories',
    label: '保存故事演练',
    description:
      '批量保存履约、领域和查阅故事，可一并保存旅程、假设和争议举证。修改本地步骤时只发送允许变化的字段。',
    inputSchema: UpsertStoriesInputSchema,
    apply: upsertStories,
  }),
  defineModelOperator({
    name: 'delete_stories',
    label: '删除故事与旅程',
    description: '按 ID 批量删除故事或旅程，可明确授权级联清理。',
    inputSchema: DeleteStoriesInputSchema,
    apply: deleteStories,
  }),
  defineModelOperator({
    name: 'mutate_rules',
    label: '保存或删除规则',
    description: '批量保存 CEL 规则及反例，或按 ID 删除规则。',
    inputSchema: MutateRulesInputSchema,
    apply: mutateRules,
  }),
  defineModelOperator({
    name: 'update_model_manifest',
    label: '更新模型资料',
    description:
      '更新模型名称、简介、入口上下文或 README。description 和 readme 传 null 可清除。',
    inputSchema: UpdateModelManifestInputSchema,
    apply: updateModelManifest,
  }),
  defineModelOperator({
    name: 'create_rule',
    label: '创建规则',
    description:
      '创建 CEL 规则。派生规则指定目标字段，其余规则指定事件和触发凭证。',
    inputSchema: z
      .object({ rule: RuleASTSchema, index: insertionIndex })
      .strict(),
    apply: (draft, { rule, index }) => ({
      createdIds: [createRuleMutator(draft, rule, index).id],
    }),
  }),
  defineModelOperator({
    name: 'update_rule',
    label: '修改规则',
    description: '更新规则说明、CEL 表达式、绑定、结果类型或触发事件。',
    inputSchema: ruleIdInput.extend({ patch: rulePatch }),
    apply: (draft, { ruleId, patch }) => {
      updateRuleMutator(draft, ruleId, patch);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'delete_rule',
    label: '删除规则',
    description: '删除指定规则。cascade 可同时清除字段的派生引用。',
    inputSchema: ruleIdInput.extend({ cascade: z.boolean().optional() }),
    apply: (draft, { ruleId, cascade }) => {
      deleteRuleMutator(draft, ruleId, { cascade });
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'add_attribute',
    label: '添加字段',
    description:
      '为指定对象添加普通字段，可指定插入位置。新建能力输出字段请使用 bind_key_data_source 的 createFromOutput。',
    inputSchema: z
      .object({
        entityId: EntityIdSchema,
        attribute: AttributeASTSchema.refine(
          (a) => a.source?.kind !== 'capability-output',
          '能力输出字段请用 bind_key_data_source，设置 decision.createFromOutput=true。',
        ),
        index: insertionIndex,
      })
      .strict(),
    apply: (draft, { entityId, attribute, index }) => {
      addAttributeMutator(draft, entityId, attribute, index);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'update_attribute',
    label: '修改字段',
    description: '按对象 ID 和字段名修改字段定义。',
    inputSchema: attributeInput.extend({
      patch: AttributeASTSchema.partial().extend({
        keyData: z.boolean().optional(),
        immutable: z.literal(true).nullish(),
      }),
    }),
    apply: (draft, { entityId, attributeName, patch }) => {
      updateAttributeMutator(
        draft,
        entityId,
        attributeName,
        patch.immutable === null
          ? { ...patch, immutable: undefined }
          : (patch as Partial<import('@evidence/schema').AttributeAST>),
      );
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'remove_attribute',
    label: '删除字段',
    description: '按对象 ID 和字段名删除字段。cascade 可同时删除其派生规则。',
    inputSchema: attributeInput.extend({ cascade: z.boolean().optional() }),
    apply: (draft, { entityId, attributeName, cascade }) => {
      removeAttributeMutator(draft, entityId, attributeName, { cascade });
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'create_entities',
    label: '创建业务对象',
    description:
      '批量创建业务对象。提供唯一业务键 key，不提供 id。引用只使用已存在对象的 ID。创建领域时同时在 domainRoots 中声明根参与方或标的物；合同和履约对使用专项算子。',
    inputSchema: z
      .object({
        entities: z.array(EntityCreationSchema).min(1),
        domainRoots: z
          .record(
            EntityKeySchema,
            z
              .array(
                NamedEntitySchema.extend({
                  kind: z.enum(['party', 'thing']),
                  attributes: z.array(AttributeASTSchema).optional(),
                }),
              )
              .min(1),
          )
          .optional(),
      })
      .strict(),
    apply: (draft, { entities, domainRoots = {} }) => {
      for (const key of Object.keys(domainRoots)) {
        if (
          !entities.some(
            (entity) =>
              entity.key === key &&
              entity.category === 'context' &&
              entity.kind === 'domain',
          )
        )
          fail('entity.shape', '请在同一批中创建根对象所属的领域上下文。');
      }
      const roots = Object.values(domainRoots).flat();
      const identities = allocateEntityIdentities(
        draft,
        [...entities, ...roots].map(({ key }) => key),
      );
      const byKey = new Map(
        identities.map((identity) => [identity.key, identity]),
      );
      for (const entity of entities) {
        const identity = byKey.get(entity.key)!;
        if (
          entity.category === 'evidence' &&
          (entity.kind === 'fulfillment_request' ||
            entity.kind === 'fulfillment_confirmation')
        )
          fail('entity.shape', '请使用履约配对算子同时提交请求、确认及引用。');
        createEntityMutator(draft, { ...entity, ...identity });
        const members = domainRoots[entity.key];
        if (!members) continue;
        for (const member of members) {
          createEntityMutator(draft, {
            ...member,
            ...byKey.get(member.key)!,
            type: 'entity',
            category: 'participant',
            contextRef: identity.id,
          });
        }
        replaceContextRootsMutator(
          draft,
          identity.id,
          members.map(({ key }) => byKey.get(key)!.id),
        );
      }
      return { createdIds: identities.map(({ id }) => id) };
    },
  }),
  defineModelOperator({
    name: 'update_entity',
    label: '更新业务对象',
    description:
      '按实体 ID 更新别名、备注、来源片段、上下文归属或凭证结构字段。仅修改适用于该实体的字段，传 null 清除可选字段；名称和 key 用 rename_entity。',
    inputSchema: z.strictObject({
      entityId: EntityIdSchema,
      patch: entityPatch,
    }),
    apply: (draft, { entityId, patch }) => {
      const entity = requireEntity(draft, entityId);
      const entries = Object.entries(patch).filter(
        ([, value]) => value !== undefined,
      );
      for (const [field] of entries) {
        if (Object.hasOwn(entityMetadata, field)) continue;
        if (entity.category === 'evidence') continue;
        if (field === 'contextRef' && entity.category !== 'context') continue;
        fail('entity.shape', '字段 ' + field + ' 不适用于该实体类别。');
      }
      updateEntityMutator(
        draft,
        entityId,
        Object.fromEntries(
          entries.map(([field, value]) => [
            field,
            value === null ? undefined : value,
          ]),
        ),
      );
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'rename_entity',
    label: '重命名业务对象',
    description:
      '可同时或分别修改 label、name、key，保留 UUID id。改 key 会更新衍生 API 路由并迁移故事 pathParameters。',
    inputSchema: renameEntityInput,
    summarize: ({ label, name, key }) =>
      label
        ? `重命名 · ${label}${key ? ` (${key})` : ''}`
        : key
          ? `修改业务键 · ${key}`
          : `修改英文名 · ${name}`,
    apply: (draft, input) => {
      renameEntityMutator(draft, input);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'rename_ubiquitous_term',
    label: '同步故事术语',
    description:
      '在模型、故事、假设和争议中同步一个业务对象名称或故事动作，保留所有标识和引用。',
    inputSchema: RenameUbiquitousTermInputSchema,
    apply: (draft, input) => {
      renameUbiquitousTerm(draft, input);
      return noCreatedIds;
    },
    summarize: ({ previousLabel, label }) => `${previousLabel} → ${label}`,
  }),
  defineModelOperator({
    name: 'rename_relationship',
    label: '修改关系名称',
    description: '修改指定关系的业务名称，保留关系 ID 和两端对象。',
    inputSchema: z
      .object({ relationshipId: DomainIdSchema, label: nonEmptyText })
      .strict(),
    apply: (draft, { relationshipId, label }) => {
      renameRelationshipMutator(draft, relationshipId, label);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'delete_entities',
    label: '删除对象',
    description:
      '原子删除指定对象。cascade 允许清理关系和派生引用。若故事等仍依赖该对象，则拒绝删除。',
    inputSchema: z
      .object({
        entityRefs: z.array(EntityRefSchema).min(1).optional(),
        entityIds: z.array(EntityIdSchema).min(1).optional(),
        cascade: z.boolean().optional(),
      })
      .strict()
      .refine(
        ({ entityRefs, entityIds }) =>
          Boolean(entityRefs) !== Boolean(entityIds),
        '请提交待删除对象的引用。',
      ),
    apply: (draft, { entityRefs, entityIds, cascade }) => {
      deleteEntitiesMutator(
        draft,
        entityRefs?.map((ref) => entityIdOf(draft, ref)) ?? entityIds!,
        { cascade },
      );
      return noCreatedIds;
    },
    summarize: ({ entityRefs, entityIds }) =>
      (entityRefs ?? entityIds!).length > 1 ? '批量删除对象' : '删除对象',
  }),
  defineModelOperator({
    name: 'delete_relationship',
    label: '删除关系',
    description: '删除指定关系，保留两端对象。',
    inputSchema: z.object({ relationshipId: DomainIdSchema }).strict(),
    apply: (draft, { relationshipId }) => {
      deleteRelationshipMutator(draft, relationshipId);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'create_relationship',
    label: '建立关系',
    description:
      '在已有实体间建立引用或扮演关系。签约用 sign_contract，违约处置用 record_breach_outcome，已有关系的流向用 set_relationship_flow 调整。系统分配关系 ID。',
    inputSchema: z.strictObject(
      {
        kind: z.enum(['references', 'plays_role'], {
          error: (issue) =>
            issue.input === 'signs'
              ? '签约请改用 sign_contract，传入 proposalRef 和 contractRef。'
              : undefined,
        }),
        sourceRef: EntityIdSchema,
        targetRef: EntityIdSchema,
        label: nonEmptyText,
        sourceCardinality: CardinalityASTSchema.optional(),
        targetCardinality: CardinalityASTSchema.optional(),
        notes: nonEmptyText.optional(),
      },
      {
        error: (issue) =>
          issue.code === 'unrecognized_keys' &&
          issue.keys.some(
            (key) => key === 'flowKind' || key === 'terminalRemedyKind',
          )
            ? `请移除多余字段 ${issue.keys.join('、')}。新增违约处置请用 record_breach_outcome，修改已有关系请用 set_relationship_flow。`
            : undefined,
      },
    ),
    apply: createTypedRelationshipMutator,
  }),
  defineModelOperator({
    name: 'sign_contract',
    label: '签约创建合同',
    description:
      '建立终局报价方案到合同的签约关系。传入两端的 UUID，系统分配关系 ID。',
    inputSchema: z.strictObject({
      proposalRef: EntityIdSchema,
      contractRef: EntityIdSchema,
      label: nonEmptyText.optional(),
      sourceCardinality: CardinalityASTSchema.optional(),
      targetCardinality: CardinalityASTSchema.optional(),
      notes: nonEmptyText.optional(),
    }),
    apply: (draft, { proposalRef, contractRef, label, ...fields }) =>
      createTypedRelationshipMutator(draft, {
        ...fields,
        kind: 'signs',
        sourceRef: proposalRef,
        targetRef: contractRef,
        label: label ?? '签约创建',
      }),
  }),
  defineModelOperator({
    name: 'set_relationship_flow',
    label: '调整关系流向',
    description:
      '设置关系流向和备注。终极救济仅适用于 escalation。切换到 primary 或 breach_compensation 自动清除终极救济；传 null 可清除备注或 escalation 的救济。',
    inputSchema: z.strictObject({
      relationshipId: DomainIdSchema,
      flowKind: RelationshipFlowKindSchema,
      terminalRemedyKind: TerminalRemedyKindSchema.nullish(),
      notes: nonEmptyText.nullish(),
    }),
    apply: (draft, { relationshipId, flowKind, ...fields }) => {
      setRelationshipFlowMutator(draft, relationshipId, flowKind, fields);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'update_relationship_cardinality',
    label: '调整关系基数',
    description:
      '设置引用或签约关系一端的数量约束，省略 cardinality 可清除该端约束。',
    inputSchema: z
      .object({
        relationshipId: DomainIdSchema,
        end: z.enum(['source', 'target']),
        cardinality: CardinalityASTSchema.optional(),
      })
      .strict(),
    apply: updateRelationshipCardinalityMutator,
  }),
  defineModelOperator({
    name: 'rebind_responsible_role',
    label: '切换责任角色',
    description:
      '在凭证所属上下文内切换参与方角色。省略 responsibleRoleRef 可清除绑定。',
    inputSchema: z
      .object({
        evidenceRef: EntityIdSchema,
        responsibleRoleRef: EntityIdSchema.optional(),
      })
      .strict(),
    apply: rebindResponsibleRoleMutator,
  }),
  defineModelOperator({
    name: 'set_context_roots',
    label: '设置上下文根对象',
    description:
      '登记同一上下文内的合同根凭证或领域聚合根。前期上下文可使用默认渠道入口。',
    inputSchema: z.strictObject({
      contextRef: EntityIdSchema,
      rootRefs: z.array(EntityIdSchema),
    }),
    apply: (draft, { contextRef, rootRefs }) => {
      replaceContextRootsMutator(draft, contextRef, rootRefs);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'create_contract_context',
    label: '创建合同上下文',
    description:
      '一次创建合同上下文、双方当事人和带签约时标的根合同。无需已有上下文角色；需要绑定已有角色时使用 expand_context_role。',
    inputSchema: z.strictObject({
      contextKey: EntityKeySchema,
      name: nonEmptyText,
      label: nonEmptyText,
      partyA: NamedEntitySchema.optional(),
      partyB: NamedEntitySchema.optional(),
      contractKey: EntityKeySchema.optional(),
      contractLabel: nonEmptyText.optional(),
      contractName: nonEmptyText.optional(),
    }),
    apply: createContractContextOperator,
  }),
  defineModelOperator({
    name: 'expand_context_role',
    label: '创建合约上下文',
    description:
      '展开未绑定的上下文角色，创建合同、双方当事人和扮演关系。省略名称时沿用角色的业务名，省略 key 时自动分配业务键。',
    inputSchema: z
      .object({
        contextRoleId: EntityIdSchema,
        newContextKey: EntityKeySchema.optional(),
        contractName: nonEmptyText.optional(),
        contractLabel: nonEmptyText.optional(),
      })
      .strict(),
    apply: expandContextRoleOperator,
    summarize: (input) =>
      input.contractLabel
        ? `创建合约上下文 · ${input.contractLabel}`
        : '创建合约上下文',
  }),
  defineModelOperator({
    name: 'promote_evidence_to_confirmation',
    label: '升格为履约确认',
    description:
      '在同一操作中，把普通凭证升格为现有履约请求的确认；保留凭证 ID 并迁移时标。',
    inputSchema: z.strictObject({
      evidenceRef: EntityIdSchema,
      requestRef: EntityIdSchema,
    }),
    apply: (draft, { evidenceRef, requestRef }) => {
      const entity = requireEntity(draft, evidenceRef);
      if (
        entity.category !== 'evidence' ||
        entity.kind !== 'other_evidence' ||
        (entity.stage !== undefined && entity.stage !== 'fulfillment')
      )
        fail('entity.shape', '只能升格履约阶段或未指定阶段的普通凭证。');
      if (!isFulfillmentRequest(requireEntity(draft, requestRef)))
        fail('entity.shape', '请选择已有的履约请求。');
      return splitEvidenceToPairMutator(draft, {
        evidenceRef,
        request: { mode: 'reuse', ref: requestRef },
      });
    },
  }),
  defineModelOperator({
    name: 'split_evidence_to_pair',
    label: '从凭证形成履约对',
    description:
      '复用原凭证 ID 作为确认。只有业务确实有对应的履约主张时才新建或复用请求。填报项只绑定实际传递的字段，两端保持同一合同归属。',
    inputSchema: SplitEvidenceToPairInputSchema,
    apply: splitEvidenceToPairMutator,
    summarize: ({ evidenceRef }) => `补齐履约请求 · ${evidenceRef}`,
  }),
  defineModelOperator({
    name: 'link_channel_response',
    label: '关联渠道协商轮次',
    description:
      '用 responseRef 指向 predecessorRef：报价回应询价，或反要约回应报价。同一前期上下文内不得成环。',
    inputSchema: LinkChannelResponseInputSchema,
    apply: linkChannelResponseMutator,
    summarize: ({ responseRef }) => `关联渠道协商轮次 · ${responseRef}`,
  }),
  defineModelOperator({
    name: 'identify_subject_matter',
    label: '关联标的物',
    description:
      '复用或创建领域标的物，记录凭证的引用及可选基数。渠道入口可选 entryPlacement；anchored 需唯一 1..1 引用。',
    inputSchema: IdentifySubjectMatterInputSchema,
    apply: identifySubjectMatterMutator,
  }),
  defineModelOperator({
    name: 'bind_party_role',
    label: '绑定参与方角色',
    description:
      '在合同或前期上下文中创建或复用参与方角色，可关联已有参与方和同一上下文中由其负责的凭证。保留已有责任。',
    inputSchema: BindPartyRoleInputSchema,
    apply: bindPartyRoleMutator,
    summarize: ({ contextRef }) => `绑定参与方角色 · ${contextRef}`,
  }),
  defineModelOperator({
    name: 'define_role_capability',
    label: '定义角色能力',
    description:
      '按操作名创建或更新领域或第三方角色的输入、输出、错误码及幂等约定。操作输出由 bind_key_data_source 绑定，新增凭证字段时设 decision.createFromOutput=true。',
    inputSchema: z
      .object({ roleRef: EntityIdSchema, operation: CapabilityOperationSchema })
      .strict(),
    apply: defineRoleCapabilityMutator,
  }),
  defineModelOperator({
    name: 'remove_role_capability',
    label: '删除角色能力',
    description:
      '按操作名删除能力契约。cascade 同时解除字段来源；删除最后一个操作时一并移除凭证对角色的引用边。',
    inputSchema: z
      .object({
        roleRef: EntityIdSchema,
        operation: AttributeNameSchema,
        cascade: z.boolean().optional(),
      })
      .strict(),
    apply: removeRoleCapabilityMutator,
  }),
  defineModelOperator({
    name: 'bind_boundary_role',
    label: '绑定边界角色',
    description: '让凭证引用同一上下文内的领域、第三方或上下文角色。',
    inputSchema: z
      .object({
        evidenceRef: EntityIdSchema,
        boundaryRoleRef: EntityIdSchema,
        label: nonEmptyText.optional(),
      })
      .strict(),
    apply: bindBoundaryRoleMutator,
  }),
  defineModelOperator({
    name: 'link_cross_context_evidence',
    label: '建立跨合同直连',
    description: '从来源凭证引用另一合同内的目标凭证，可指定两端基数。',
    inputSchema: z
      .object({
        sourceRef: EntityIdSchema,
        targetRef: EntityIdSchema,
        label: nonEmptyText.optional(),
        sourceCardinality: CardinalityASTSchema.optional(),
        targetCardinality: CardinalityASTSchema.optional(),
      })
      .strict(),
    apply: linkCrossContextEvidenceMutator,
  }),
  defineModelOperator({
    name: 'assign_fulfillment_context',
    label: '为整组履约关联同一合同',
    description:
      '将请求、确认及同合同的补偿分支一并挂到已存在的合同上下文。如果凭证已归属另一合同，则拒绝这次变更。',
    inputSchema: AssignFulfillmentContextInputSchema,
    apply: assignFulfillmentContextMutator,
    summarize: ({ requestRef }) => `确定履约归属 · ${requestRef}`,
  }),
  defineModelOperator({
    name: 'roleify_and_invert_dependency',
    label: '反转依赖并隔离变化点',
    description:
      '用能力角色替换两个跨合同确认间的直连。可指定角色，或使用 auto 复用提供方已扮演的同合同角色并按需创建。',
    inputSchema: RoleifyConfirmationIntentSchema,
    apply: roleifyConfirmationMutator,
    summarize: ({ targetConfirmationRef, providerConfirmationRef }) =>
      `反转依赖 · ${targetConfirmationRef} ⇢ ${providerConfirmationRef}`,
  }),
  defineModelOperator({
    name: 'bind_key_data_source',
    label: '确定字段来源',
    description:
      '登记关键数据及来源。direct 来源支持 fact（凭证自身形成的事实）、reference（引用上游属性）和 capability-output（能力输出）。绑定能力输出时可设 decision.createFromOutput=true，创建继承输出含义、类型和必填性的字段。也支持绑定 CEL 规则和清除来源。',
    inputSchema: BindKeyDataSourceInputSchema,
    apply: bindKeyDataSourceMutator,
    summarize: ({ evidenceRef, attribute }) =>
      `追溯 ${evidenceRef}#${attribute}`,
  }),
  defineModelOperator({
    name: 'record_breach_outcome',
    label: '记录违约处理',
    description:
      '记录已确认的违约处置。补偿确认凭证未知时省略 confirmation，只创建补偿请求及违约边；后续用 split_evidence_to_pair 复用该请求。也支持已确认的争议移交，原请求可以是补偿请求。只提交有业务依据的规则。',
    // MCP publishes an object schema. The mutator parses the refined contract.
    inputSchema: RecordBreachOutcomeInputSyntaxSchema,
    apply: (draft, input) => recordBreachOutcomeMutator(draft, input),
    summarize: ({ outcome, condition }) =>
      `${outcome.kind === 'compensation_pair' ? '约定履约补救' : '启动终极救济'} · ${condition}`,
  }),
  defineModelOperator({
    name: 'harden_subgraph_to_l2',
    label: '局部契约硬化',
    description: '由后台队列将通过交付校验的工程字段写入指定修订。',
    inputSchema: HardenSubgraphInputSchema,
    apply: applySubgraphHardening,
  }),
  defineModelOperator({
    name: 'record_assumptions',
    label: '登记业务假设',
    description:
      '登记材料未确定的业务口径；提供现实替代项及原始故事或步骤引用。此工具不能确认假设。',
    inputSchema: z.strictObject({
      assumptions: AssumptionSchema.array().min(1),
    }),
    apply: (draft, { assumptions }) => recordAssumptions(draft, assumptions),
  }),
  defineModelOperator({
    name: 'resolve_assumptions',
    label: '拍板业务假设',
    description:
      '只记录用户已明确做出的选择。改选时先同步相关故事、凭证与演练数值，再提交本轮授权的决议。',
    inputSchema: z.strictObject({
      resolutions: AssumptionResolutionSchema.array().min(1),
    }),
    apply: (draft, { resolutions }) => resolveAssumptions(draft, resolutions),
  }),
  defineModelOperator({
    name: 'upsert_dispute_playbacks',
    label: '登记争议举证',
    description:
      '用具体金额、数量或时间写当事人的主张，用故事步骤、字段和实际演练值记录证据链。缺值时省略 proofValue 并说明缺口。',
    inputSchema: z.strictObject({
      disputes: DisputePlaybackSchema.array().min(1),
    }),
    apply: (draft, { disputes }) => upsertDisputePlaybacks(draft, disputes),
  }),
  defineModelOperator({
    name: 'review_dispute',
    label: '核对争议举证',
    description: '记录业务方确认的举证结果或凭证缺口。',
    inputSchema: z.strictObject({
      id: DomainIdSchema,
      status: z.enum(['accepted', 'gap_reported']),
    }),
    apply: (draft, { id, status }) => reviewDispute(draft, id, status),
  }),
  defineModelOperator({
    name: 'spawn_variation_story',
    label: '新增第二例子',
    description:
      '按用户选定的变化点，创建一条独立短故事，并可登记连接它的旅程。提前建立真实的签约前渠道或可替换履约关系。',
    inputSchema: z.strictObject({
      sourceStoryId: DomainIdSchema,
      variationKind: VariationKindSchema,
      title: nonEmptyText,
      description: nonEmptyText,
      story: DomainStoryASTSchema,
      journey: DomainJourneyASTSchema.optional(),
    }),
    apply: (
      draft,
      { sourceStoryId, variationKind, title, description, story, journey },
    ) => {
      const source = draft.stories.find(({ id }) => id === sourceStoryId);
      const context = draft.entities.find(
        ({ id }) => id === story.primaryContextRef,
      );
      if (
        !source ||
        source.primaryContextRef === story.primaryContextRef ||
        context?.category !== 'context'
      )
        throw new Error('第二例子须有独立上下文和有效的主线。');
      if (variationKind === 'pre_contract' && context.kind !== 'pre_contract')
        throw new Error('签约前的第二例子需要一个协商渠道。');
      if (
        variationKind === 'roleify_and_invert_dependency' &&
        !journey?.roleBindings?.some(
          ({ providerStoryId }) => providerStoryId === story.id,
        )
      )
        throw new Error('第二个履约方式须绑定到主线已有的接收环节。');
      createStory(draft, {
        ...story,
        title,
        description,
        tags: [
          ...new Set([...(story.tags ?? []), `variation:${sourceStoryId}`]),
        ],
      });
      if (journey) upsertJourney(draft, journey);
      return { createdIds: [story.id] };
    },
  }),
  defineModelOperator({
    name: 'upsert_story_step',
    label: '更新故事步骤',
    description:
      '按故事和步骤 ID 新增或更新一个本地凭证步骤。领域数据种子通过 replace_story 写入 fixtures。',
    inputSchema: storyIdInput.extend({ step: StoryStepASTSchema }),
    apply: (draft, { storyId, step }) => {
      upsertStoryStep(draft, storyId, step);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'reorder_story_steps',
    label: '调整故事步骤顺序',
    description: '按给定顺序排列故事的全部本地步骤，保留继承步骤。',
    inputSchema: storyIdInput.extend({
      stepIds: z.array(StoryStepIdSchema).min(1),
    }),
    apply: (draft, { storyId, stepIds }) => {
      reorderStorySteps(draft, storyId, stepIds);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'remove_story_step',
    label: '删除故事步骤',
    description: '删除指定本地步骤。删除最后一步时可使用 delete_story。',
    inputSchema: storyIdInput.extend({ stepId: StoryStepIdSchema }),
    apply: (draft, { storyId, stepId }) => {
      removeStoryStep(draft, storyId, stepId);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'replace_story',
    label: '更新业务场景',
    description: '替换指定故事的业务元数据和步骤，保留故事 ID。',
    inputSchema: storyInput,
    apply: (draft, { story }) => {
      replaceStory(draft, story);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'delete_story',
    label: '删除故事',
    description: '删除故事并回收独占资源，存在强依赖时需明确确认级联。',
    inputSchema: storyIdInput.extend({
      cascade: z.boolean().optional(),
      recycleDomainRefs: z.array(z.string()).optional(),
      deleteJourneys: z.boolean().optional(),
    }),
    apply: (draft, { storyId, ...options }) => {
      deleteStory(draft, storyId, options);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'batch_add_evidence_stubs',
    label: '铺设凭证',
    description:
      '批量写入带归属、责任角色及完整时标的询价、方案或履约事实凭证。渠道入口必须提供 subjectRef 标的物或声明 subjectMatter 为 service；后续轮次通过 predecessorRef 引用前一轮。可通过 fulfillmentPairs 同时提交请求与确认，或引用同一合同内已有的凭证角色。合同使用 create_contract_context。',
    inputSchema: BatchAddEvidenceInputSchema,
    apply: batchAddEvidenceMutator,
  }),
  defineModelOperator({
    name: 'create_story',
    label: '创建领域故事',
    description:
      '在一个合同或前期上下文中创建故事，所有本地工作对象归属同一上下文。用 prerequisites 引用已完成事实，用 role.evidence 槽位委托跨合同协作；被调用故事通过 inputs 声明入参。未知的 asOf 和 values 可省略。',
    inputSchema: storyInput,
    apply: (draft, { story }) => {
      createStory(draft, story);
      return { createdIds: [story.id] };
    },
  }),
  defineModelOperator({
    name: 'upsert_read_story',
    label: '保存查阅故事',
    description:
      '独立声明 GET 读者、前置故事、查阅断言及拒绝角色。人工编辑的故事使用 authored，自动同步时保留。',
    inputSchema: z.strictObject({ story: ReadStorySchema }),
    apply: (draft, { story }) => {
      const exists = draft.readStories.some((s) => s.id === story.id);
      const readStories = [
        ...draft.readStories.filter((s) => s.id !== story.id),
        story,
      ];
      assertValidDomainModel({ ...draft, readStories });
      draft.readStories = readStories;
      return { createdIds: exists ? [] : [story.id] };
    },
  }),
  defineModelOperator({
    name: 'upsert_domain_story',
    label: '保存领域生命周期',
    description:
      '为自研领域聚合保存独立生命周期。创建子实体用 parentStepRef，访问已有资源用 targetStepRef。只使用本领域的参与方角色。',
    inputSchema: z.strictObject({ story: AggregateStorySchema }),
    apply: (draft, { story }) => upsertDomainStory(draft, story),
  }),
  defineModelOperator({
    name: 'delete_domain_story',
    label: '删除领域生命周期',
    description: '删除没有被旅程或规则引用的领域故事。',
    inputSchema: storyIdInput,
    apply: (draft, { storyId }) => {
      deleteDomainStory(draft, storyId);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'upsert_journey',
    label: '保存组合旅程',
    description:
      '用 rootStoryId 装配端到端旅程。prerequisiteBindings 的 targetRef 填根故事前置键或 storyId#前置键，可指定 providerStoryId、截止 stepId 和 instanceOverrides 演练参数。roleBindings 只绑定可达槽位，返回凭证必须通过 plays_role 扮演该槽位。',
    inputSchema: z.strictObject({ journey: DomainJourneyASTSchema }),
    apply: (draft, { journey }) => {
      const created = !draft.journeys.some(({ id }) => id === journey.id);
      upsertJourney(draft, journey);
      return { createdIds: created ? [journey.id] : [] };
    },
  }),
  defineModelOperator({
    name: 'delete_journey',
    label: '删除组合旅程',
    description: '移除组合旅程，不删除其引用的短故事。',
    inputSchema: z.strictObject({ journeyId: DomainIdSchema }),
    apply: (draft, { journeyId }) => {
      deleteJourney(draft, journeyId);
      return { createdIds: [] };
    },
  }),
  defineModelOperator({
    name: 'fork_story',
    label: '创建故事分支',
    description:
      '从同一合同的履约请求或有违约补偿、争议升级出边的凭证分叉。继承截至锚点的业务事实，分支凭证写入 steps。跨合同补救另建故事，引用上游违约凭证。',
    inputSchema: DomainStoryASTSyntaxSchema.omit({
      type: true,
      kind: true,
    }).extend({
      forkedFrom: StoryForkAnchorSchema,
    }),
    apply: (draft, input) => {
      forkStory(draft, input);
      return { createdIds: [input.id] };
    },
  }),
] as const;

type Definition = (typeof definitions)[number];
export type ModelOperatorName = Definition['name'];
export const MODEL_OPERATOR_NAMES: readonly ModelOperatorName[] = Object.freeze(
  definitions.map(({ name }) => name),
);

type OperatorRegistry = { readonly [Def in Definition as Def['name']]: Def };
export const MODEL_OPERATORS = Object.freeze(
  Object.fromEntries(definitions.map((def) => [def.name, def])),
) as OperatorRegistry;

export type OperatorCommand<
  TName extends ModelOperatorName = ModelOperatorName,
> = {
  [Name in TName]: {
    readonly operator: Name;
    readonly input: z.input<OperatorRegistry[Name]['inputSchema']>;
  };
}[TName];

export type OperatorResultFor<TName extends ModelOperatorName> = ReturnType<
  OperatorRegistry[TName]['apply']
>;
