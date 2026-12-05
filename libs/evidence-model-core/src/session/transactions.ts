import { z } from 'zod';
import { jsonValuesEqual } from '@evidence-poc/evidence-cel';
import {
  ModelPatchRequestSchema,
  type DomainModelDocument,
  type JsonPatchOperation,
} from '@evidence-poc/evidence-schema';
import {
  MODEL_OPERATORS,
  type DualChannelOperatorName,
  type ModelOperatorName,
  type OperatorSource,
} from '../operators/registry.js';
import type { EntityIdentity } from '../mutations/entityMutations.js';
import type { OperatorResult } from '../mutations/operators.js';
import type { OperatorCommand } from '../operators/registry.js';
import { executeOperator } from '../operators/execute.js';
import { documentChanges } from './documentChanges.js';
import { prepareModelPatchBatch } from './jsonPatches.js';

export const RAW_PATCH_OPERATOR = 'apply_model_patch';
export type ModelWriteOperatorName =
  | ModelOperatorName
  | typeof RAW_PATCH_OPERATOR;
/** Names for consumers that display writes without executing their implementations. */
export const MODEL_WRITE_OPERATOR_NAMES: readonly ModelWriteOperatorName[] =
  Object.freeze([
    RAW_PATCH_OPERATOR,
    ...Object.values(MODEL_OPERATORS).map(({ name }) => name),
  ]);
export type ExternalOperatorSource = Exclude<OperatorSource, 'ui'>;

export const modelOperatorLabel = (operator: ModelWriteOperatorName): string =>
  operator === RAW_PATCH_OPERATOR
    ? '应用模型补丁'
    : MODEL_OPERATORS[operator].label;

export interface ModelTransaction<
  TSource extends OperatorSource = OperatorSource,
> {
  readonly operator: TSource extends 'ui'
    ? DualChannelOperatorName
    : ModelWriteOperatorName;
  readonly source: TSource;
  readonly rationale: string;
  readonly patches: readonly JsonPatchOperation[];
  readonly inversePatches: readonly JsonPatchOperation[];
  readonly affectedIds: readonly string[];
  readonly createdIds: readonly string[];
  readonly createdEntities: readonly EntityIdentity[];
}

export type CommittedOperatorTransaction =
  ModelTransaction<ExternalOperatorSource>;

export interface ModelPatchRequest {
  readonly operator: ModelWriteOperatorName;
  readonly rationale: string;
  readonly patches: readonly JsonPatchOperation[];
  /** A typed request carries only a baseline test; the host runs the command. */
  readonly command?: OperatorCommand;
}

export type ModelPatchResult =
  | {
      success: true;
      appliedCommands: readonly ModelWriteOperatorName[];
      createdIds: readonly string[];
      createdEntities: readonly EntityIdentity[];
      operatorResult?: OperatorResult;
    }
  | { success: false; error: string; code?: string };

const ModelOperatorPatchRequestSchema = ModelPatchRequestSchema.extend({
  operator: z.custom<ModelWriteOperatorName>(
    (value) =>
      typeof value === 'string' &&
      (value === RAW_PATCH_OPERATOR || Object.hasOwn(MODEL_OPERATORS, value)),
    '未知的模型算子。',
  ),
  command: z
    .object({ operator: z.string(), input: z.unknown() })
    .strict()
    .optional(),
});

const protectedRules =
  '通用补丁不能增删或修改规则，请使用 create_rule / update_rule / delete_rule 算子。';
const protectedCapabilities =
  '角色能力契约请使用 define_role_capability / remove_role_capability 算子。';
const protectedAttributes =
  '通用补丁不能增删或修改实体属性，请使用 add_attribute / update_attribute / remove_attribute 或 bind_key_data_source 算子。';

function assertRawPatchBoundary(patches: readonly JsonPatchOperation[]): void {
  for (const patch of patches) {
    const pointers = 'from' in patch ? [patch.path, patch.from] : [patch.path];
    for (const pointer of pointers) {
      if (/^\/entities\/[^/]+\/capabilities(?:\/|$)/.test(pointer))
        throw new Error(protectedCapabilities);
      if (/^\/rules(?:\/|$)/.test(pointer)) throw new Error(protectedRules);
      if (/^\/entities\/[^/]+\/attributes(?:\/|$)/.test(pointer))
        throw new Error(protectedAttributes);
    }
  }
}

function assertRawPatchResult(
  before: DomainModelDocument,
  after: DomainModelDocument,
): void {
  const entitiesById = new Map(
    before.entities.map((entity) => [entity.id, entity]),
  );
  const identityError =
    '通用补丁不能创建、删除对象或改动对象的 id / key；请使用类型化算子。';
  if (after.entities.length !== before.entities.length)
    throw new Error(identityError);
  // A replacement at the root, collection or entity still has to preserve protected members.
  if (
    before.rules !== after.rules &&
    !jsonValuesEqual(before.rules, after.rules)
  )
    throw new Error(protectedRules);
  for (const entity of after.entities) {
    const original = entitiesById.get(entity.id);
    if (!original || original.key !== entity.key)
      throw new Error(identityError);
    entitiesById.delete(entity.id);
    if (
      !jsonValuesEqual(
        original.category === 'role' ? original.capabilities : undefined,
        entity.category === 'role' ? entity.capabilities : undefined,
      )
    )
      throw new Error(protectedCapabilities);
    const { attributes } = original;
    if (
      attributes !== entity.attributes &&
      !jsonValuesEqual(attributes, entity.attributes)
    )
      throw new Error(protectedAttributes);
  }
  const ids = [
    ...after.entities,
    ...after.relationships,
    ...after.rules,
    ...after.stories,
  ].map(({ id }) => id);
  if (
    new Set(ids).size !== ids.length ||
    new Set(after.entities.map(({ key }) => key)).size !== after.entities.length
  )
    throw new Error('模型 ID 或实体业务键重复。');
}

export function prepareCommittedTransaction(
  document: DomainModelDocument,
  request: ModelPatchRequest,
  source: ExternalOperatorSource,
): {
  document: DomainModelDocument;
  transaction: CommittedOperatorTransaction | null;
  operatorResult?: OperatorResult;
} {
  const { operator, rationale, patches, command } =
    ModelOperatorPatchRequestSchema.parse(request);
  if (operator !== RAW_PATCH_OPERATOR) {
    if (
      command?.operator !== operator ||
      patches.length !== 1 ||
      patches[0]?.op !== 'test' ||
      patches[0].path !== ''
    )
      throw new Error(
        '模型算子需要类型化入参与完整的基线文档，不能提交原始修改。',
      );
    if (!jsonValuesEqual(document, patches[0].value))
      throw new Error('模型算子的基线已过期，请重新读取模型后重试。');
    // executeOperator validates the input with this operator's strict schema and
    // validates the whole draft before allowing the transaction to commit.
    const executed = executeOperator(document, command as OperatorCommand, {
      source,
    });
    return {
      document: executed.document,
      operatorResult: executed.result,
      transaction: executed.patches.length
        ? {
            operator,
            source,
            rationale: executed.rationale,
            patches: executed.patches,
            inversePatches: executed.inversePatches,
            affectedIds: executed.affectedIds,
            createdIds: executed.createdIds,
            createdEntities: executed.createdEntities,
          }
        : null,
    };
  }
  if (command !== undefined) throw new Error('通用补丁不能包含算子入参。');
  assertRawPatchBoundary(patches);
  const prepared = prepareModelPatchBatch(document, patches);
  assertRawPatchResult(document, prepared.document);
  if (!prepared.patches.length) return { document, transaction: null };

  return {
    document: prepared.document,
    transaction: {
      operator,
      source,
      rationale,
      patches: prepared.patches,
      inversePatches: prepared.inversePatches,
      ...documentChanges(document, prepared.document),
    },
  };
}
