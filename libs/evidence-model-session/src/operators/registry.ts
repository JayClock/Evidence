import type { Draft } from 'immer';
import { type DomainModelDocument } from '@evidence/schema';
import { z } from 'zod';
import {
  summarizeEntities,
  upsertEntities,
} from '../mutations/batchEntities.js';
import {
  deleteRelationships,
  upsertRelationships,
} from '../mutations/batchRelationships.js';
import { mutateRules } from '../mutations/batchRules.js';
import { deleteStories, upsertStories } from '../mutations/batchStories.js';
import { deleteEntitiesMutator } from '../mutations/entityMutations.js';
import {
  growContract,
  growDomain,
  growFulfillment,
} from '../mutations/growthOperators.js';
import { updateModelManifest } from '../mutations/manifest.js';
import {
  roleifyConfirmationMutator,
  type OperatorResult,
} from '../mutations/operators.js';
import { entityIdOf } from '../mutations/resolveRef.js';
import { createStory, upsertJourney } from '../mutations/storyMutations.js';
import {
  recordAssumptions,
  resolveAssumptions,
  reviewDispute,
  upsertDisputePlaybacks,
} from '../mutations/storyReviewMutations.js';
import { traceEvidence } from '../mutations/traceEvidence.js';
import { renameUbiquitousTerm } from './renameUbiquitousTerm.js';
import { renameFlow } from './renameFlow.js';
import { operatorContracts } from '../contracts.js';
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
    ...operatorContracts.grow_domain,
    apply: growDomain,
    summarize: ({ context }) => `领域生长「${context.label}」`,
  }),
  defineModelOperator({
    ...operatorContracts.grow_contract,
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
    ...operatorContracts.grow_fulfillment,
    apply: growFulfillment,
    summarize: ({ fulfillmentPairs, breachOutcomes }) =>
      `履约生长（${fulfillmentPairs.length} 组履约对 + ${breachOutcomes.length} 项违约处置）`,
  }),
  defineModelOperator({
    ...operatorContracts.trace_evidence,
    apply: traceEvidence,
    summarize: ({ anchorEvidenceRef }) => `凭证追溯「${anchorEvidenceRef}」`,
  }),
  defineModelOperator({
    ...operatorContracts.upsert_entities,
    apply: upsertEntities,
    summarize: summarizeEntities,
  }),
  defineModelOperator({
    ...operatorContracts.upsert_relationships,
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
    ...operatorContracts.delete_relationships,
    apply: deleteRelationships,
    summarize: ({ relationshipIds }) =>
      relationshipIds.length === 1
        ? '删除关系'
        : `删除 ${relationshipIds.length} 条关系`,
  }),
  defineModelOperator({
    ...operatorContracts.upsert_stories,
    apply: upsertStories,
    summarize: ({ stories = [], journeys = [] }) => {
      const count = stories.length + journeys.length;
      if (count > 1) return `保存 ${count} 个故事或旅程`;
      const title = stories[0]?.story?.title ?? journeys[0]?.title;
      return title ? `保存演练「${title}」` : '保存故事演练';
    },
  }),
  defineModelOperator({
    ...operatorContracts.delete_stories,
    apply: deleteStories,
    summarize: ({ storyIds = [], journeyIds = [] }) => {
      const count = storyIds.length + journeyIds.length;
      return count === 1 ? '删除故事或旅程' : `删除 ${count} 个故事或旅程`;
    },
  }),
  defineModelOperator({
    ...operatorContracts.mutate_rules,
    apply: mutateRules,
  }),
  defineModelOperator({
    ...operatorContracts.update_model_manifest,
    apply: updateModelManifest,
  }),

  defineModelOperator({
    ...operatorContracts.rename_ubiquitous_term,
    apply: (draft, input) => {
      renameUbiquitousTerm(draft, input);
      return noCreatedIds;
    },
    summarize: ({ previousLabel, label }) => `${previousLabel} → ${label}`,
  }),
  defineModelOperator({
    ...operatorContracts.rename_flow,
    apply: renameFlow,
    summarize: ({ rename }) =>
      `${rename.source.id} → ${rename.mode === 'id' ? rename.newId : rename.newTitle}`,
  }),

  defineModelOperator({
    ...operatorContracts.delete_entities,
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
    ...operatorContracts.roleify_and_invert_dependency,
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
    ...operatorContracts.record_assumptions,
    apply: (draft, { assumptions }) => recordAssumptions(draft, assumptions),
  }),
  defineModelOperator({
    ...operatorContracts.resolve_assumptions,
    apply: (draft, { resolutions }) => resolveAssumptions(draft, resolutions),
  }),
  defineModelOperator({
    ...operatorContracts.upsert_dispute_playbacks,
    apply: (draft, { disputes }) => upsertDisputePlaybacks(draft, disputes),
  }),
  defineModelOperator({
    ...operatorContracts.review_dispute,
    apply: (draft, { id, status }) => reviewDispute(draft, id, status),
  }),
  defineModelOperator({
    ...operatorContracts.spawn_variation_story,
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
export { MODEL_OPERATOR_NAMES } from '../operatorLabels.js';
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
