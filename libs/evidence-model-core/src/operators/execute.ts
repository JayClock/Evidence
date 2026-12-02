import { produceWithPatches } from 'immer';
import { ZodError } from 'zod';
import {
  DomainModelDocumentSchema,
  DomainModelValidationError,
  type DomainModelDocument,
  type JsonPatchOperation,
} from '@evidence-poc/evidence-schema';
import type { EntityIdentity } from '../mutations/entityMutations.js';
import { ModelMutationError } from '../mutations/errors.js';
import type { OperatorResult } from '../mutations/operators.js';
import { documentChanges } from '../session/documentChanges.js';
import { toJsonPatches } from '../session/jsonPatches.js';
import { snapshotRecipeResult } from '../session/recipeResult.js';
import {
  MODEL_OPERATORS,
  type ModelOperatorDefinition,
  type ModelOperatorName,
  type OperatorCommand,
  type OperatorResultFor,
  type OperatorSource,
} from './registry.js';

export interface OperatorExecutionResult<
  TResult extends OperatorResult = OperatorResult,
  TName extends ModelOperatorName = ModelOperatorName,
> {
  readonly operator: TName;
  readonly rationale: string;
  readonly result: TResult;
  readonly document: DomainModelDocument;
  readonly patches: readonly JsonPatchOperation[];
  readonly inversePatches: readonly JsonPatchOperation[];
  readonly affectedIds: readonly string[];
  readonly createdIds: readonly string[];
  readonly createdEntities: readonly EntityIdentity[];
}

export function executeOperator<TName extends ModelOperatorName>(
  document: DomainModelDocument,
  command: OperatorCommand<TName>,
  options: { source: OperatorSource },
): OperatorExecutionResult<OperatorResultFor<TName>, TName>;
export function executeOperator(
  document: DomainModelDocument,
  command: OperatorCommand,
  { source }: { source: OperatorSource },
): OperatorExecutionResult {
  const { operator } = command;
  if (!Object.hasOwn(MODEL_OPERATORS, operator))
    throw new ModelMutationError(
      'operator.unknown',
      `未知的模型算子 ${operator}。`,
    );
  // The parser, apply callback and summarizer are selected together.
  const def = MODEL_OPERATORS[operator] as ModelOperatorDefinition;
  if (source === 'ui' && def.channel === 'ai-only')
    throw new ModelMutationError(
      'operator.channelForbidden',
      `画布不能调用算子 ${operator}。`,
    );

  const input = def.inputSchema.parse(command.input);
  let result!: OperatorResult;
  const [next, patches, inversePatches] = produceWithPatches(
    document,
    (draft) => {
      try {
        result = snapshotRecipeResult(def.apply(draft, input));
      } catch (error) {
        if (
          error instanceof ModelMutationError ||
          error instanceof DomainModelValidationError ||
          error instanceof ZodError
        )
          throw error;
        throw new ModelMutationError(
          'operator.rejected',
          error instanceof Error ? error.message : '模型算子被拒绝。',
        );
      }
      DomainModelDocumentSchema.parse(draft);
    },
  );

  return {
    operator,
    rationale: def.summarize?.(input, result) ?? def.label,
    result,
    document: next,
    patches: toJsonPatches(patches),
    inversePatches: toJsonPatches(inversePatches),
    ...documentChanges(document, next),
  };
}
