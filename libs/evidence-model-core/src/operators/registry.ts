import { z } from 'zod';
import { nonEmptyText, renameEntityInput } from './inputSchemas.js';
import {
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
  DomainStoryASTSchema,
  DomainStoryASTSyntaxSchema,
  IdentifySubjectMatterInputSchema,
  LinkProposalToRfpInputSchema,
  RecordBreachOutcomeInputSyntaxSchema,
  RoleifyConfirmationIntentSchema,
  SplitEvidenceToPairInputSchema,
  StoryForkAnchorSchema,
  StoryStepASTSchema,
  StoryFixtureASTSchema,
  StoryStepIdSchema,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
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
  linkProposalToRfpMutator,
  rebindResponsibleRoleMutator,
} from '../mutations/businessBindings.js';
import {
  allocateEntityIdentities,
  createEntityMutator,
  deleteEntitiesMutator,
  renameEntityMutator,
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
import {
  expandContextRoleOperator,
  roleifyConfirmationMutator,
  type OperatorResult,
} from '../mutations/operators.js';
import {
  deleteRelationshipMutator,
  linkCrossContextEvidenceMutator,
  renameRelationshipMutator,
  updateRelationshipCardinalityMutator,
} from '../mutations/relationshipMutations.js';
import {
  copyScenario,
  createScenario,
  createStory,
  deleteStory,
  forkStory,
  removeStoryStep,
  reorderStorySteps,
  replaceStory,
  upsertStoryStep,
} from '../mutations/storyMutations.js';

export type OperatorChannelScope = 'dual' | 'ai-only';
export type OperatorSource = 'ui' | 'agent' | 'mcp';

export interface ModelOperatorDefinition<
  TName extends string = string,
  TSchema extends z.ZodType = z.ZodType,
  TResult extends OperatorResult = OperatorResult,
  TChannel extends OperatorChannelScope = OperatorChannelScope,
> {
  readonly name: TName;
  readonly label: string;
  readonly description: string;
  readonly channel: TChannel;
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
  TChannel extends OperatorChannelScope,
>(definition: ModelOperatorDefinition<TName, TSchema, TResult, TChannel>) {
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

const definitions = [
  defineModelOperator({
    name: 'create_rule',
    label: '创建规则',
    description:
      '创建 CEL 规则。派生规则指定目标字段，其余规则指定事件和触发凭证。',
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
    inputSchema: attributeInput.extend({ patch: AttributeASTSchema.partial() }),
    apply: (draft, { entityId, attributeName, patch }) => {
      updateAttributeMutator(draft, entityId, attributeName, patch);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'remove_attribute',
    label: '删除字段',
    description: '按对象 ID 和字段名删除字段。cascade 可同时删除其派生规则。',
    channel: 'dual',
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
      '批量创建业务对象。提供唯一业务键 key，不提供 id。引用只使用已存在对象的 ID。创建参与方或标的物时，contextRef 必须是所属领域上下文的 ID，缺少所属领域时请先创建。',
    channel: 'dual',
    inputSchema: z
      .object({ entities: z.array(EntityCreationSchema).min(1) })
      .strict(),
    apply: (draft, { entities }) => {
      const identities = allocateEntityIdentities(
        draft,
        entities.map(({ key }) => key),
      );
      entities.forEach((entity, index) =>
        createEntityMutator(draft, { ...entity, ...identities[index]! }),
      );
      return { createdIds: identities.map(({ id }) => id) };
    },
  }),
  defineModelOperator({
    name: 'rename_entity',
    label: '重命名业务对象',
    description:
      '可同时或分别修改 label、name、key，保留 UUID id。改 key 会更新衍生 API 路由并迁移故事 pathParameters。',
    channel: 'dual',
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
    name: 'rename_relationship',
    label: '修改关系名称',
    description: '修改指定关系的业务名称，保留关系 ID 和两端对象。',
    channel: 'dual',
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
    channel: 'dual',
    inputSchema: z
      .object({
        entityIds: z.array(EntityIdSchema).min(1),
        cascade: z.boolean().optional(),
      })
      .strict(),
    apply: (draft, { entityIds, cascade }) => {
      deleteEntitiesMutator(draft, entityIds, { cascade });
      return noCreatedIds;
    },
    summarize: ({ entityIds }) =>
      entityIds.length > 1 ? '批量删除对象' : '删除对象',
  }),
  defineModelOperator({
    name: 'delete_relationship',
    label: '删除关系',
    description: '删除指定关系，保留两端对象。',
    channel: 'dual',
    inputSchema: z.object({ relationshipId: DomainIdSchema }).strict(),
    apply: (draft, { relationshipId }) => {
      deleteRelationshipMutator(draft, relationshipId);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'update_relationship_cardinality',
    label: '调整引用基数',
    description:
      '设置引用关系一端的数量约束，省略 cardinality 可清除该端约束。',
    channel: 'dual',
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
    channel: 'dual',
    inputSchema: z
      .object({
        evidenceRef: EntityIdSchema,
        responsibleRoleRef: EntityIdSchema.optional(),
      })
      .strict(),
    apply: rebindResponsibleRoleMutator,
  }),
  defineModelOperator({
    name: 'expand_context_role',
    label: '创建合约上下文',
    description:
      '展开未绑定的上下文角色，创建合同、双方当事人和扮演关系。省略名称时沿用角色的业务名，省略 key 时自动分配业务键。',
    channel: 'dual',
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
    name: 'split_evidence_to_pair',
    label: '从凭证形成履约对',
    description:
      '复用原凭证 ID 作为确认。只有业务确实有对应的履约主张时才新建或复用请求。填报项只绑定实际传递的字段，两端保持同一合同归属。',
    channel: 'dual',
    inputSchema: SplitEvidenceToPairInputSchema,
    apply: splitEvidenceToPairMutator,
    summarize: ({ evidenceRef }) => `补齐履约请求 · ${evidenceRef}`,
  }),
  defineModelOperator({
    name: 'link_proposal_to_rfp',
    label: '关联报价与询价',
    description:
      '记录已确认的报价响应哪张询价。两者须同属一个前期上下文或都没有归属。',
    channel: 'dual',
    inputSchema: LinkProposalToRfpInputSchema,
    apply: linkProposalToRfpMutator,
    summarize: ({ proposalRef }) => `关联报价与询价 · ${proposalRef}`,
  }),
  defineModelOperator({
    name: 'identify_subject_matter',
    label: '关联标的物',
    description:
      '记录凭证涉及的已确认标的物。复用已有标的物，或在已存在的领域上下文中创建。',
    channel: 'dual',
    inputSchema: IdentifySubjectMatterInputSchema,
    apply: identifySubjectMatterMutator,
  }),
  defineModelOperator({
    name: 'bind_party_role',
    label: '绑定参与方角色',
    description:
      '在合同或前期上下文中创建或复用参与方角色，可关联已有参与方和同一上下文中由其负责的凭证。保留已有责任。',
    channel: 'dual',
    inputSchema: BindPartyRoleInputSchema,
    apply: bindPartyRoleMutator,
    summarize: ({ contextRef }) => `绑定参与方角色 · ${contextRef}`,
  }),
  defineModelOperator({
    name: 'define_role_capability',
    label: '定义角色能力',
    description:
      '按操作名创建或更新领域或第三方角色的输入、输出、错误码及幂等约定。操作输出由 bind_key_data_source 绑定，新增凭证字段时设 decision.createFromOutput=true。',
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
    inputSchema: AssignFulfillmentContextInputSchema,
    apply: assignFulfillmentContextMutator,
    summarize: ({ requestRef }) => `确定履约归属 · ${requestRef}`,
  }),
  defineModelOperator({
    name: 'roleify_and_invert_dependency',
    label: '反转依赖并隔离变化点',
    description:
      '用能力角色替换两个跨合同确认间的直连。可指定角色，或使用 auto 复用提供方已扮演的同合同角色并按需创建。',
    channel: 'dual',
    inputSchema: RoleifyConfirmationIntentSchema,
    apply: roleifyConfirmationMutator,
    summarize: ({ targetConfirmationRef, providerConfirmationRef }) =>
      `反转依赖 · ${targetConfirmationRef} ⇢ ${providerConfirmationRef}`,
  }),
  defineModelOperator({
    name: 'bind_key_data_source',
    label: '确定字段来源',
    description:
      '登记关键数据及来源。绑定能力输出时使用 direct 决策及 capability-output 来源；新字段设置 decision.createFromOutput=true，自动继承输出的名称含义、类型及必填性。也支持申请输入、结果事实、合同参数、领域属性、前序凭证、CEL 规则及清除来源。',
    channel: 'dual',
    inputSchema: BindKeyDataSourceInputSchema,
    apply: bindKeyDataSourceMutator,
    summarize: ({ evidenceRef, attribute }) =>
      `追溯 ${evidenceRef}#${attribute}`,
  }),
  defineModelOperator({
    name: 'record_breach_outcome',
    label: '记录违约处理',
    description:
      '为已确认的触发条件记录补偿履约对或争议移交边界。原请求也可以是补偿请求。只提交有业务依据的规则。',
    channel: 'dual',
    // MCP publishes an object schema. The mutator parses the refined contract.
    inputSchema: RecordBreachOutcomeInputSyntaxSchema,
    apply: recordBreachOutcomeMutator,
    summarize: ({ outcome, condition }) =>
      `${outcome.kind === 'compensation_pair' ? '约定履约补救' : '启动终极救济'} · ${condition}`,
  }),
  defineModelOperator({
    name: 'upsert_story_step',
    label: '更新故事步骤',
    description:
      '按故事和步骤 ID 新增或更新一个本地凭证步骤。领域数据种子通过 replace_story 写入 fixtures。',
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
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
    channel: 'dual',
    inputSchema: storyInput,
    apply: (draft, { story }) => {
      replaceStory(draft, story);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'delete_story',
    label: '删除故事',
    description: '删除指定故事。如果仍有子故事引用，则拒绝删除。',
    channel: 'dual',
    inputSchema: storyIdInput,
    apply: (draft, { storyId }) => {
      deleteStory(draft, storyId);
      return noCreatedIds;
    },
  }),
  defineModelOperator({
    name: 'create_scenario',
    label: '创建验收场景',
    description: '根据已经录入的步骤创建主履约场景，并自动分配故事 ID。',
    channel: 'dual',
    inputSchema: z
      .object({
        title: nonEmptyText,
        primaryContextRef: EntityIdSchema,
        steps: z.array(StoryStepASTSchema).min(1),
        fixtures: z.array(StoryFixtureASTSchema).optional(),
      })
      .strict(),
    apply: (draft, { title, primaryContextRef, steps, fixtures }) => {
      const storyId = createScenario(
        draft,
        title,
        primaryContextRef,
        steps,
        fixtures,
      );
      return { storyId, createdIds: [storyId] };
    },
  }),
  defineModelOperator({
    name: 'copy_scenario',
    label: '复制验收场景',
    description: '按新标题复制已有场景，并将本地步骤引用指向副本中的步骤。',
    channel: 'dual',
    inputSchema: storyIdInput.extend({ title: nonEmptyText }),
    apply: (draft, { storyId, title }) => {
      const copyId = copyScenario(draft, storyId, title);
      return { storyId: copyId, createdIds: [copyId] };
    },
  }),
  defineModelOperator({
    name: 'batch_add_evidence_stubs',
    label: '铺设凭证',
    description:
      '按邀请投标、投标、合同、履约批量写入已识别的凭证。传 key，不传 id。每个实体的 name 填英文业务名，label 填纯中文业务名。可以先留空合同、角色或时标。',
    channel: 'ai-only',
    inputSchema: BatchAddEvidenceInputSchema,
    apply: batchAddEvidenceMutator,
  }),
  defineModelOperator({
    name: 'create_story',
    label: '创建领域故事',
    description:
      '从首份跨角色凭证开始写领域故事。steps 的工作对象必须是凭证。用 fixtures 声明验收依赖的外部领域资源，可用 pathParameters 引用种子 values 中的 ID。',
    channel: 'ai-only',
    inputSchema: storyInput,
    apply: (draft, { story }) => {
      createStory(draft, story);
      return { createdIds: [story.id] };
    },
  }),
  defineModelOperator({
    name: 'fork_story',
    label: '创建故事分支',
    description:
      '从父故事分叉违约处置。继承截至锚点的业务事实，跨合同凭证用 prerequisites 声明，分支凭证写入 steps。',
    channel: 'ai-only',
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
export type DualChannelOperatorName = Extract<
  Definition,
  { channel: 'dual' }
>['name'];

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

export type DualOperatorCommand<
  TName extends DualChannelOperatorName = DualChannelOperatorName,
> = OperatorCommand<TName>;

export type OperatorResultFor<TName extends ModelOperatorName> = ReturnType<
  OperatorRegistry[TName]['apply']
>;
