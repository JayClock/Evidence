import { applyPatches, produceWithPatches, type Draft } from 'immer';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import { documentChanges } from '../session/documentChanges.js';
import { snapshotRecipeResult } from '../session/recipeResult.js';
import '../session/jsonPatches.js';

export type MutationRecipe<T = void> = (draft: Draft<DomainModelDocument>) => T;

/** Exercise private mutation primitives against a draft in unit tests. */
export const runMutation = <T>(
  before: DomainModelDocument,
  recipe: MutationRecipe<T>,
) => {
  let result!: T;
  const [document, , inverse] = produceWithPatches(before, (draft) => {
    result = snapshotRecipeResult(recipe(draft));
  });
  return {
    document,
    result,
    affectedIds: documentChanges(before, document).affectedIds,
    undo: () => applyPatches(document, inverse),
  };
};
