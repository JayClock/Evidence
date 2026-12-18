import {
  AssumptionResolutionSchema,
  AssumptionSchema,
  DisputePlaybackSchema,
  DomainIdSchema,
  DomainJourneyASTSchema,
  DomainStoryASTSchema,
  RoleifyConfirmationIntentSchema,
  VariationKindSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import type { Draft } from 'immer';
import { z } from 'zod';
import {
  UpsertEntitiesInputSchema,
  summarizeEntities,
  upsertEntities,
} from '../mutations/batchEntities.js';
import {
  DeleteRelationshipsInputSchema,
  UpsertRelationshipsInputSchema,
  deleteRelationships,
  upsertRelationships,
} from '../mutations/batchRelationships.js';
import {
  MutateRulesInputSchema,
  mutateRules,
} from '../mutations/batchRules.js';
import {
  DeleteStoriesInputSchema,
  UpsertStoriesInputSchema,
  deleteStories,
  upsertStories,
} from '../mutations/batchStories.js';
import { deleteEntitiesMutator } from '../mutations/entityMutations.js';
import {
  GrowContractInputSchema,
  GrowDomainInputSchema,
  GrowFulfillmentInputSchema,
  growContract,
  growDomain,
  growFulfillment,
} from '../mutations/growthOperators.js';
import {
  UpdateModelManifestInputSchema,
  updateModelManifest,
} from '../mutations/manifest.js';
import {
  roleifyConfirmationMutator,
  type OperatorResult,
} from '../mutations/operators.js';
import { EntityRefSchema, entityIdOf } from '../mutations/resolveRef.js';
import { createStory, upsertJourney } from '../mutations/storyMutations.js';
import {
  recordAssumptions,
  resolveAssumptions,
  reviewDispute,
  upsertDisputePlaybacks,
} from '../mutations/storyReviewMutations.js';
import {
  TraceEvidenceInputSchema,
  traceEvidence,
} from '../mutations/traceEvidence.js';
import { nonEmptyText } from './inputSchemas.js';
import {
  RenameUbiquitousTermInputSchema,
  renameUbiquitousTerm,
} from './renameUbiquitousTerm.js';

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
      '同批建立渠道、当事方、合同与签约。domainParticipants 与 contracts 同级，参与者、角色和凭证各用全局唯一 key。每份合同用 roles[].playedBy 绑定参与者，contractEvidence 声明合同凭证。服务入口默认独立，单一标的入口默认嵌套。',
    inputSchema: GrowContractInputSchema,
    apply: (draft, input) => ({
      ...growContract(draft, input),
      fulfillmentRefs: input.contracts.map(
        ({ key, contractEvidence, roles }) => ({
          contractContextRef: key,
          contractEvidenceRef: contractEvidence.key,
          partyRoleRefs: roles.map((role) => role.key),
        }),
      ),
    }),
    summarize: ({ contracts }) =>
      contracts.length === 1
        ? `合同生长「${contracts[0]?.label}」`
        : `合同生长（${contracts.length} 份合同）`,
  }),
  defineModelOperator({
    name: 'grow_fulfillment',
    label: '履约生长',
    description:
      '用 grow_contract 回执 fulfillmentRefs 选合同上下文与双方角色。先定 result（确认签发方），再写 request，双边合同的请求角色可反推。用 breachOutcomes 从正常 requestRef 衍生违约救济。用 rules 同批声明守卫、不变量和派生规则，完成与违约规则分别用 fulfillmentPairs[].completionRule 和 breachOutcomes[].breachRule。CEL 时间戳直接比较，金额分量用 int(m.minorUnits)，集合用 confirmations.all(c, ...) 或 confirmations.exists(c, ...)，map、filter 同理，不支持 list.sum()。',
    inputSchema: GrowFulfillmentInputSchema,
    apply: growFulfillment,
    summarize: ({ fulfillmentPairs, breachOutcomes }) =>
      `履约生长（${fulfillmentPairs.length} 组履约对 + ${breachOutcomes.length} 项违约处置）`,
  }),
  defineModelOperator({
    name: 'trace_evidence',
    label: '凭证追溯',
    description:
      '从确认向上追溯请求或前序确认，可写 completionRules。用 supportingEvidences[].anchorRef 同批覆盖多个锚点。外部回执由本地当事方留存，沿用锚点时省略 responsibleRoleRef。第三方能力角色填入字段来源 capability-output.roleRef，禁止作为凭证责任方。',
    inputSchema: TraceEvidenceInputSchema,
    apply: traceEvidence,
    summarize: ({ anchorEvidenceRef }) => `凭证追溯「${anchorEvidenceRef}」`,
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
    summarize: ({ relationships }) => {
      const [edge] = relationships;
      if (relationships.length > 1)
        return `保存 ${relationships.length} 条关系`;
      if (edge?.label) return `保存关系「${edge.label}」`;
      if (
        edge?.sourceCardinality !== undefined ||
        edge?.targetCardinality !== undefined
      )
        return '调整关系基数';
      return '调整关系';
    },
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
      '批量保存故事、旅程、假设和争议举证。履约故事整份用 story，局部用 storyId 和 steps.upsert，二选一。仅发送允许变化的字段。journeys[].prerequisites 只填领域故事 ID，履约前置写在 story.prerequisites。basedOn 唯一匹配上游返回 id 时省略 pathParameters，有歧义时显式绑定。steps.upsert 的 values 按顶层合并，仅在明确要求删除或重建时用 removeValues 或 replaceValues。',
    inputSchema: UpsertStoriesInputSchema,
    apply: upsertStories,
    summarize: ({ stories = [], journeys = [] }) => {
      const count = stories.length + journeys.length;
      if (count > 1) return `保存 ${count} 个故事或旅程`;
      const title = stories[0]?.story?.title ?? journeys[0]?.title;
      return title ? `保存演练「${title}」` : '保存故事演练';
    },
  }),
  defineModelOperator({
    name: 'delete_stories',
    label: '删除故事与旅程',
    description: '按 ID 批量删除故事或旅程，可明确授权级联清理。',
    inputSchema: DeleteStoriesInputSchema,
    apply: deleteStories,
    summarize: ({ storyIds = [], journeyIds = [] }) => {
      const count = storyIds.length + journeyIds.length;
      return count === 1 ? '删除故事或旅程' : `删除 ${count} 个故事或旅程`;
    },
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
    name: 'delete_entities',
    label: '删除对象',
    description:
      '原子删除指定对象。cascade 允许清理关系和派生引用。若故事等仍依赖该对象，则拒绝删除。',
    inputSchema: z
      .object({
        entityRefs: z.array(EntityRefSchema).min(1),
        cascade: z.boolean().optional(),
      })
      .strict(),
    apply: (draft, { entityRefs, cascade }) => {
      deleteEntitiesMutator(
        draft,
        entityRefs.map((ref) => entityIdOf(draft, ref)),
        { cascade },
      );
      return noCreatedIds;
    },
    summarize: ({ entityRefs }) =>
      entityRefs.length > 1 ? '批量删除对象' : '删除对象',
  }),

  defineModelOperator({
    name: 'roleify_and_invert_dependency',
    label: '反转依赖并隔离变化点',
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
    apply: (
      draft,
      { targetConfirmationRef, providerConfirmationRef, socket },
    ) =>
      roleifyConfirmationMutator(draft, {
        targetConfirmationRef: entityIdOf(draft, targetConfirmationRef),
        providerConfirmationRef: entityIdOf(draft, providerConfirmationRef),
        socket:
          socket.mode === 'reuse'
            ? { ...socket, ref: entityIdOf(draft, socket.ref) }
            : socket,
      }),
    summarize: ({ targetConfirmationRef, providerConfirmationRef }) =>
      `反转依赖 · ${targetConfirmationRef} ⇢ ${providerConfirmationRef}`,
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
