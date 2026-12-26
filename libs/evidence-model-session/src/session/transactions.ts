import type { JsonPatchOperation } from './jsonPatchSchema.js';
import { z } from 'zod';
import {
  equalJsonData,
  isDomainModelDocumentShape,
  type DomainModelDocument,
} from '@evidence/schema';
import type { ToolFailureTarget } from '../toolRecovery.js';
import {
  MODEL_OPERATOR_NAMES,
  type ModelOperatorName,
  type OperatorCommand,
} from '../operators/registry.js';
import type { EntityIdentity } from '../mutations/entityMutations.js';
import type { OperatorResult } from '../mutations/operators.js';
import { executeOperator } from '../operators/execute.js';
import { ModelMutationError } from '../mutations/errors.js';
import type { OperatorDiagnostic } from '../operators/operatorDiagnostics.js';

/** Records where a transaction originated, independently of operator execution. */
export type OperatorSource = 'ui' | 'agent' | 'mcp';
export type ExternalOperatorSource = Exclude<OperatorSource, 'ui'>;

export { modelOperatorLabel } from '../operatorLabels.js';

export interface ModelTransaction<
  TSource extends OperatorSource = OperatorSource,
> {
  readonly operator: ModelOperatorName;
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
  readonly operator: ModelOperatorName;
  readonly rationale: string;
  readonly command: OperatorCommand;
  readonly baseline: DomainModelDocument;
}

export type ModelPatchResult =
  | {
      success: true;
      appliedCommands: readonly ModelOperatorName[];
      createdIds: readonly string[];
      createdEntities: readonly EntityIdentity[];
      operatorResult?: OperatorResult;
    }
  | {
      success: false;
      error: string;
      code?: string;
      diagnostic?: OperatorDiagnostic;
      target?: ToolFailureTarget;
    };

const OperatorNameSchema = z.enum(MODEL_OPERATOR_NAMES, {
  error: '未知的模型算子。',
});
const ModelOperatorPatchRequestSchema = z.strictObject({
  operator: OperatorNameSchema,
  rationale: z.string().trim().min(1),
  command: z.strictObject({ operator: OperatorNameSchema, input: z.unknown() }),
  // The caller's snapshot is compared as-is, never normalized or used as the draft.
  baseline: z.custom<DomainModelDocument>(isDomainModelDocumentShape),
});

export function prepareCommittedTransaction(
  document: DomainModelDocument,
  request: ModelPatchRequest,
  source: ExternalOperatorSource,
  maintainReads?: import('../operators/execute.js').MaintainReads,
): {
  document: DomainModelDocument;
  transaction: CommittedOperatorTransaction | null;
  operatorResult: OperatorResult;
} {
  const { operator, command, baseline } =
    ModelOperatorPatchRequestSchema.parse(request);
  if (command.operator !== operator)
    throw new Error('提交的算子名称与命令不一致。');
  if (!equalJsonData(document, baseline))
    throw new ModelMutationError(
      'transaction.stale',
      '模型算子的基线已过期，请重新读取模型后重试。',
    );

  // Select the strict input schema on the host. Only the host produces patches.
  const executed = executeOperator(
    document,
    command as OperatorCommand,
    maintainReads,
  );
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
