import type { RelationshipAST } from '@evidence-poc/evidence-schema';

/** How a change relates to the object the active model draws. */
export type OverlayChange = 'added' | 'removed' | 'modified';

/**
 * Marks the objects a pending agent patch touches.
 *
 * Rings only recolour objects the model already draws, so the picture stays the
 * model the user is editing rather than a proposal that has not been accepted.
 */
export interface ModelOverlay {
  marks: ReadonlyMap<string, OverlayChange>;
  edgeMarks: ReadonlyMap<string, OverlayChange>;
  removedEdges: readonly RelationshipAST[];
  contextRemovals: ReadonlyMap<string, { nodes: number; edges: number }>;
}
