import { z } from 'zod';
import {
  DomainModelDocumentSchema,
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
import { documentChanges } from './documentChanges.js';
import { prepareModelPatchBatch } from './jsonPatches.js';

export const RAW_PATCH_OPERATOR = 'apply_model_patch';
export type ModelWriteOperatorName =
  | ModelOperatorName
  | typeof RAW_PATCH_OPERATOR;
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
}

export type CommittedOperatorTransaction =
  ModelTransaction<ExternalOperatorSource>;

export interface ModelPatchRequest {
  readonly operator: ModelWriteOperatorName;
  readonly rationale: string;
  readonly patches: readonly JsonPatchOperation[];
}

export type ModelPatchResult =
  | {
      success: true;
      appliedCommands: readonly ModelWriteOperatorName[];
      createdIds: readonly string[];
    }
  | { success: false; error: string; code?: string };

const ModelOperatorPatchRequestSchema = ModelPatchRequestSchema.extend({
  operator: z.custom<ModelWriteOperatorName>(
    (value) =>
      typeof value === 'string' &&
      (value === RAW_PATCH_OPERATOR || Object.hasOwn(MODEL_OPERATORS, value)),
    '未知的模型算子。',
  ),
});

export function prepareCommittedTransaction(
  document: DomainModelDocument,
  request: ModelPatchRequest,
  source: ExternalOperatorSource,
): {
  document: DomainModelDocument;
  transaction: CommittedOperatorTransaction | null;
} {
  const { operator, rationale, patches } =
    ModelOperatorPatchRequestSchema.parse(request);
  if (
    operator !== RAW_PATCH_OPERATOR &&
    (patches[0]?.op !== 'test' || patches[0].path !== '')
  )
    throw new Error('模型算子需要校验完整的基线文档。');

  const prepared = prepareModelPatchBatch(document, patches);
  if (operator !== RAW_PATCH_OPERATOR)
    DomainModelDocumentSchema.parse(prepared.document);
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
