import type { Draft, Patch } from 'immer';
import type {
  DomainModelDocument,
  JsonPatchOperation,
} from '@evidence-poc/evidence-schema';

export type HistoryPatches =
  | {
      format: 'immer';
      patches: readonly Patch[];
      inversePatches: readonly Patch[];
    }
  | {
      format: 'json';
      patches: readonly JsonPatchOperation[];
      inversePatches: readonly JsonPatchOperation[];
    };

export type HistoryEntry = HistoryPatches & {
  readonly label: string;
  readonly affectedIds: readonly string[];
};

/** Return values are detached from Immer drafts before the recipe scope closes. */
export type ModelRecipe<TResult = void> = (
  draft: Draft<DomainModelDocument>,
) => TResult;

export type ModelSelection =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'entities';
      readonly primaryId: string;
      readonly nodeIds: readonly string[];
      readonly attributeName: string | null;
    }
  | { readonly kind: 'relationship'; readonly edgeId: string };

const noNodes: readonly string[] = [];
export const primaryNodeIdOf = (selection: ModelSelection) =>
  selection.kind === 'entities' ? selection.primaryId : null;
export const selectedNodeIdsOf = (selection: ModelSelection) =>
  selection.kind === 'entities' ? selection.nodeIds : noNodes;
export const selectedEdgeIdOf = (selection: ModelSelection) =>
  selection.kind === 'relationship' ? selection.edgeId : null;

export type ModelSessionEvent =
  | {
      type: 'document-changed';
      commands: readonly string[];
      affectedIds: readonly string[];
    }
  | { type: 'document-lock-changed'; locked: boolean }
  | { type: 'selection-changed'; selection: ModelSelection }
  | { type: 'history-changed'; canUndo: boolean; canRedo: boolean };
