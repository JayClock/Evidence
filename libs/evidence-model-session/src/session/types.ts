import type { TurnCheckpoint } from './createModelSession.js';
import type { ModelTransaction } from './transactions.js';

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
  | ({
      type: 'document-changed';
      action: 'commit' | 'undo' | 'redo';
      checkpoint?: TurnCheckpoint;
    } & (
      | { transaction: ModelTransaction }
      | { transactions: readonly ModelTransaction[] }
    ))
  | { type: 'document-changed'; action: 'reload' }
  | { type: 'document-lock-changed'; locked: boolean }
  | { type: 'selection-changed'; selection: ModelSelection }
  | { type: 'history-changed'; canUndo: boolean; canRedo: boolean };
