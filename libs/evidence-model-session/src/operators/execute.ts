import type { JsonPatchOperation } from '../session/jsonPatchSchema.js';
import { produceWithPatches, current } from 'immer';
import { reopenChangedEvidence } from '../mutations/storyReviewMutations.js';
import { ZodError } from 'zod';
import {
  DomainModelDocumentSchema,
  DomainModelValidationError,
} from '@evidence/model-core';
import type { DomainModelDocument } from '@evidence/schema';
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
} from './registry.js';
import { captureOperatorDiagnostic } from './operatorDiagnostics.js';

export type MaintainReads = (
  before: DomainModelDocument,
  after: DomainModelDocument,
) => DomainModelDocument['readStories'];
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
  maintainReads?: MaintainReads,
): OperatorExecutionResult<OperatorResultFor<TName>, TName>;
export function executeOperator(
  document: DomainModelDocument,
  command: OperatorCommand,
  maintainReads?: MaintainReads,
): OperatorExecutionResult {
  const { operator } = command;
  if (!Object.hasOwn(MODEL_OPERATORS, operator))
    throw new ModelMutationError(
      'operator.unknown',
      `未知的模型算子 ${operator}。`,
    );
  // The parser, apply callback and summarizer are selected together.
  const def = MODEL_OPERATORS[operator] as ModelOperatorDefinition;

  const parsed = def.inputSchema.safeParse(command.input);
  if (!parsed.success) {
    captureOperatorDiagnostic(parsed.error, command.input, document);
    throw parsed.error;
  }
  const input = parsed.data;
  let result!: OperatorResult;
  const [next, patches, inversePatches] = produceWithPatches(
    document,
    (draft) => {
      try {
        // Generated reads can refer to an edited prefix. Refresh them from the final story draft.
        const descriptionOnly =
          command.operator === 'upsert_stories' &&
          !!command.input.descriptions?.length &&
          !command.input.journeys?.length &&
          !command.input.stories?.length &&
          !command.input.assumptions?.length &&
          !command.input.disputePlaybacks?.length;
        const sync =
          maintainReads &&
          operator !== 'delete_stories' &&
          operator !== 'rename_flow' &&
          !descriptionOnly;
        const editing =
          sync &&
          command.operator === 'upsert_stories' &&
          Boolean(
            command.input.journeys?.length ||
              command.input.stories?.some(({ kind }) => kind !== 'read'),
          );
        if (editing)
          draft.readStories = draft.readStories.filter(
            (s) => s.origin === 'authored',
          );
        result = snapshotRecipeResult(def.apply(draft, input));
        if (sync) {
          const after = current(draft);
          const sources = editing
            ? {
                ...after,
                readStories: [
                  ...after.readStories,
                  ...document.readStories.filter(
                    (story) =>
                      story.origin !== 'authored' &&
                      !after.readStories.some(({ id }) => id === story.id),
                  ),
                ],
              }
            : after;
          const reads = maintainReads(document, sources);
          if (reads !== after.readStories) draft.readStories = reads;
        }
        // Renaming moves evidence pointers, not the reviewed proof.
        if (operator !== 'rename_flow') reopenChangedEvidence(document, draft);
        DomainModelDocumentSchema.parse(draft);
      } catch (error) {
        captureOperatorDiagnostic(error, input, document, draft);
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
    ...(operator === 'rename_flow' && { createdIds: [] }),
  };
}
