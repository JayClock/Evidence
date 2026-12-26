import {
  AssumptionResolutionSchema,
  VariationKindSchema,
} from './storyReviewInputs.js';
import { modelOperatorLabel } from './operatorLabels.js';
import {
  AssumptionSchema,
  DisputePlaybackSchema,
  DomainIdSchema,
  DomainJourneyASTSchema,
  DomainStoryASTSchema,
} from '@evidence/schema';
import { z } from 'zod';
import { UpsertEntitiesInputSchema } from './mutations/batchEntities.js';
import {
  DeleteRelationshipsInputSchema,
  UpsertRelationshipsInputSchema,
} from './mutations/batchRelationships.js';
import { MutateRulesInputSchema } from './mutations/batchRules.js';
import {
  DeleteStoriesInputSchema,
  UpsertStoriesInputSchema,
} from './mutations/batchStories.js';
import {
  GrowContractInputSchema,
  GrowDomainInputSchema,
  GrowFulfillmentInputSchema,
} from './mutations/growthOperators.js';
import { UpdateModelManifestInputSchema } from './mutations/manifest.js';
import { EntityRefSchema } from './mutations/resolveRef.js';
import { TraceEvidenceInputSchema } from './mutations/traceEvidence.js';
import {
  nonEmptyText,
  FlowRenameCommitSchema,
  RoleifyConfirmationIntentSchema,
} from './operators/inputSchemas.js';
import { RenameUbiquitousTermInputSchema } from './operators/renameUbiquitousTerm.js';
export { previewFlowRename } from './operators/renameFlow.js';

export const operatorContracts = {
  grow_domain: {
    name: 'grow_domain',
    label: modelOperatorLabel('grow_domain'),
    description:
      '在一个事务中长出自研领域、聚合根、当地角色、聚合关系及写入规则。使用业务 key 引用同批对象。',
    inputSchema: GrowDomainInputSchema,
  },
  grow_contract: {
    name: 'grow_contract',
    label: modelOperatorLabel('grow_contract'),
    description:
      '同批建立渠道、当事方、合同与签约。domainParticipants 与 contracts 同级，参与者、角色和凭证各用全局唯一 key。每份合同用 roles[].playedBy 绑定参与者，contractEvidence 声明合同凭证。服务入口默认独立，单一标的入口默认嵌套。',
    inputSchema: GrowContractInputSchema,
  },
  grow_fulfillment: {
    name: 'grow_fulfillment',
    label: modelOperatorLabel('grow_fulfillment'),
    description:
      '用 grow_contract 回执 fulfillmentRefs 选合同上下文与双方角色。先定 result（确认签发方），再写 request，双边合同的请求角色可反推。用 breachOutcomes 从正常 requestRef 衍生违约救济。用 rules 同批声明守卫、不变量和派生规则，完成与违约规则分别用 fulfillmentPairs[].completionRule 和 breachOutcomes[].breachRule。CEL 时间戳直接比较，金额分量用 int(m.minorUnits)。逐笔判断用 all 或 exists；分次回款按同币种最小单位累计至截止时刻（含）：`confirmations.filter(c, c.confirmed_at <= request.expired_at).map(c, c.paid_minor_units).sum() >= request.requested_minor_units`。sum() 只接受 CEL int 列表，空列表为 0，非整数或总额超出有符号 64 位范围时报错。',
    inputSchema: GrowFulfillmentInputSchema,
  },
  trace_evidence: {
    name: 'trace_evidence',
    label: modelOperatorLabel('trace_evidence'),
    description:
      '从确认向上追溯请求或前序确认，可写 completionRules。用 supportingEvidences[].anchorRef 同批覆盖多个锚点。外部回执由本地当事方留存，沿用锚点时省略 responsibleRoleRef。第三方能力角色填入字段来源 capability-output.roleRef，禁止作为凭证责任方。',
    inputSchema: TraceEvidenceInputSchema,
  },
  upsert_entities: {
    name: 'upsert_entities',
    label: modelOperatorLabel('upsert_entities'),
    description:
      '批量创建或修改业务对象、属性、来源、能力和根对象。所有实体引用可用 key 或 UUID。',
    inputSchema: UpsertEntitiesInputSchema,
  },
  upsert_relationships: {
    name: 'upsert_relationships',
    label: modelOperatorLabel('upsert_relationships'),
    description:
      '按关系 ID 或关系类型及两端实体引用批量创建或更新。基数传 null 可清除。',
    inputSchema: UpsertRelationshipsInputSchema,
  },
  delete_relationships: {
    name: 'delete_relationships',
    label: modelOperatorLabel('delete_relationships'),
    description: '按 ID 批量删除关系，保留两端对象。',
    inputSchema: DeleteRelationshipsInputSchema,
  },
  upsert_stories: {
    name: 'upsert_stories',
    label: modelOperatorLabel('upsert_stories'),
    description:
      '批量保存故事、旅程、假设和争议举证。仅修改说明时使用 descriptions（类型、已有 ID、新说明），不提交整条记录。履约故事整份用 story，局部用 storyId 和 steps.upsert 或 cast。cast 记录本例中的角色显示名，可用角色业务键或 UUID。仅发送允许变化的字段。journeys[].prerequisites 只填领域故事 ID，履约前置写在 story.prerequisites。basedOn 唯一匹配上游返回 id 时省略 pathParameters，有歧义时显式绑定。steps.upsert 的 values 按顶层合并，仅在明确要求删除或重建时用 removeValues 或 replaceValues。',
    inputSchema: UpsertStoriesInputSchema,
  },
  delete_stories: {
    name: 'delete_stories',
    label: modelOperatorLabel('delete_stories'),
    description: '按 ID 批量删除故事或旅程，可明确授权级联清理。',
    inputSchema: DeleteStoriesInputSchema,
  },
  mutate_rules: {
    name: 'mutate_rules',
    label: modelOperatorLabel('mutate_rules'),
    description: '批量保存 CEL 规则及反例，或按 ID 删除规则。',
    inputSchema: MutateRulesInputSchema,
  },
  update_model_manifest: {
    name: 'update_model_manifest',
    label: modelOperatorLabel('update_model_manifest'),
    description:
      '更新模型名称、简介、入口上下文或 README。description 和 readme 传 null 可清除。',
    inputSchema: UpdateModelManifestInputSchema,
  },
  rename_ubiquitous_term: {
    name: 'rename_ubiquitous_term',
    label: modelOperatorLabel('rename_ubiquitous_term'),
    description:
      '在模型、故事、假设和争议中同步一个业务对象名称或故事动作，保留所有标识和引用。',
    inputSchema: RenameUbiquitousTermInputSchema,
  },
  rename_flow: {
    name: 'rename_flow',
    label: modelOperatorLabel('rename_flow'),
    description:
      '按明确类型和 ID 重命名已有故事或旅程。先用 preview_flow_rename 查看影响，经用户确认后原样传回 rename 和 previewRevision。mode=title 只改标题；mode=id 迁移模型内引用，不更新外部消费者。',
    inputSchema: FlowRenameCommitSchema,
  },
  delete_entities: {
    name: 'delete_entities',
    label: modelOperatorLabel('delete_entities'),
    description:
      '原子删除指定对象。cascade 允许清理关系和派生引用。若故事等仍依赖该对象，则拒绝删除。',
    inputSchema: z
      .object({
        entityRefs: z.array(EntityRefSchema).min(1),
        cascade: z.boolean().optional(),
      })
      .strict(),
  },
  roleify_and_invert_dependency: {
    name: 'roleify_and_invert_dependency',
    label: modelOperatorLabel('roleify_and_invert_dependency'),
    description:
      '用能力角色替换两个跨合同确认间的直连。可指定角色，或使用 auto 复用提供方已扮演的同合同角色并按需创建。',
    inputSchema: RoleifyConfirmationIntentSchema.extend({
      targetConfirmationRef: EntityRefSchema,
      providerConfirmationRef: EntityRefSchema,
      socket: z.discriminatedUnion('mode', [
        RoleifyConfirmationIntentSchema.shape.socket.options[0],
        RoleifyConfirmationIntentSchema.shape.socket.options[1].extend({
          ref: EntityRefSchema,
        }),
        RoleifyConfirmationIntentSchema.shape.socket.options[2],
      ]),
    }),
  },
  record_assumptions: {
    name: 'record_assumptions',
    label: modelOperatorLabel('record_assumptions'),
    description:
      '登记材料未确定的业务口径；提供现实替代项及原始故事或步骤引用。此工具不能确认假设。',
    inputSchema: z.strictObject({
      assumptions: AssumptionSchema.array().min(1),
    }),
  },
  resolve_assumptions: {
    name: 'resolve_assumptions',
    label: modelOperatorLabel('resolve_assumptions'),
    description:
      '只记录用户已明确做出的选择。改选时先同步相关故事、凭证与演练数值，再提交本轮授权的决议。',
    inputSchema: z.strictObject({
      resolutions: AssumptionResolutionSchema.array().min(1),
    }),
  },
  upsert_dispute_playbacks: {
    name: 'upsert_dispute_playbacks',
    label: modelOperatorLabel('upsert_dispute_playbacks'),
    description:
      '用具体金额、数量或时间写当事人的主张，用故事步骤、字段和实际演练值记录证据链。缺值时省略 proofValue 并说明缺口。',
    inputSchema: z.strictObject({
      disputes: DisputePlaybackSchema.array().min(1),
    }),
  },
  review_dispute: {
    name: 'review_dispute',
    label: modelOperatorLabel('review_dispute'),
    description: '记录业务方确认的举证结果或凭证缺口，也可重新审阅。',
    inputSchema: z.strictObject({
      id: DomainIdSchema,
      status: z.enum(['accepted', 'gap_reported', 'pending_review']),
    }),
  },
  spawn_variation_story: {
    name: 'spawn_variation_story',
    label: modelOperatorLabel('spawn_variation_story'),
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
  },
} as const;
export { ModelMutationError } from './mutations/errors.js';
export {
  EntityRefSchema,
  findEntityByRef,
  resolveEntityInDraft,
} from './mutations/resolveRef.js';
export { StoryReviewFocusSchema } from './selection/storyReviewFocus.js';
export { describeSelectionContext } from './selection/selectionContext.js';
export type * from './index.js';
export {
  FlowRenameCommitSchema,
  FlowRenameRequestSchema,
  RoleifyConfirmationIntentSchema,
  type FlowRenameCommit,
  type FlowRenameRequest,
  type RoleifyConfirmationIntent,
} from './operators/inputSchemas.js';
export * from './storyReviewInputs.js';
export {
  JsonPatchSchema,
  type JsonPatchOperation,
} from './session/jsonPatchSchema.js';
