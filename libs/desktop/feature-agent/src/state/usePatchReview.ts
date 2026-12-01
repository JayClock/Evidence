import { useCallback, useMemo, useSyncExternalStore } from 'react';

import {
  createDomainGraph,
  diffDomainModels,
  type ModelDiff,
  type ModelSession,
  type ModelTransaction,
} from '@evidence-poc/evidence-model-core';
import type {
  DomainModelDocument,
  RelationshipAST,
} from '@evidence-poc/evidence-schema';

import type {
  ModelOverlay,
  OverlayChange,
} from '@evidence-poc/desktop-feature-canvas';
import {
  describeBusinessChanges,
  type PatchBusinessChange,
} from './patchBusinessChanges';

/** Net changes and ordered operator steps for one pending turn. */
export interface PatchReview {
  turnId: string;
  transactions: readonly [ModelTransaction, ...ModelTransaction[]];
  focusNodeId?: string;
  businessChanges: readonly PatchBusinessChange[];
  counts: Pick<
    ModelDiff['summary'],
    'addedCount' | 'removedCount' | 'modifiedCount' | 'keyDataChangedCount'
  >;
  addedIds: readonly string[];
  removedIds: readonly string[];
  modifiedIds: readonly string[];
  addedEdgeIds: readonly string[];
  removedEdgeIds: readonly string[];
  modifiedEdgeIds: readonly string[];
  /** Rings the canvas draws so the change is visible where it happened. */
  overlay: ModelOverlay;
  revertable: boolean;
}

export interface PatchReviewController {
  review: PatchReview | null;
  hasPending: () => boolean;
  /** Commits the turn to history and closes the review. */
  accept: () => void;
  /** Restores the snapshot from before the turn. */
  revert: () => void;
}

const overlayFor = (
  diff: ModelDiff,
  before: DomainModelDocument,
  after: DomainModelDocument,
): ModelOverlay => {
  const marks = new Map<string, OverlayChange>();
  const edgeMarks = new Map<string, OverlayChange>();
  const removedEdges: RelationshipAST[] = [];
  const contextRemovals = new Map<string, { nodes: number; edges: number }>();
  const previous = createDomainGraph(before);
  const remainingIds = new Set(after.entities.map(({ id }) => id));
  const removalContext = (id: string, includeSelf: boolean) => {
    const entity = previous.getEntity(id);
    if (!entity) return undefined;
    const owner =
      entity.category === 'context'
        ? includeSelf
          ? entity.id
          : entity.parentContextRef
        : entity.contextRef;
    return (
      owner &&
      previous
        .contextPath(owner)
        .filter(({ id }) => remainingIds.has(id))
        .at(-1)?.id
    );
  };
  const countRemoval = (id: string, kind: 'nodes' | 'edges') => {
    const counts = contextRemovals.get(id) ?? { nodes: 0, edges: 0 };
    counts[kind]++;
    contextRemovals.set(id, counts);
  };

  for (const entity of [...diff.contexts, ...diff.entities]) {
    if (entity.changeType !== 'unchanged') {
      marks.set(entity.id, entity.changeType);
    }
    if (entity.changeType === 'removed') {
      const owner = removalContext(entity.id, false);
      if (owner) countRemoval(owner, 'nodes');
    }
  }

  for (const edge of diff.relationships) {
    if (edge.changeType === 'unchanged') continue;
    edgeMarks.set(edge.id, edge.changeType);
    if (edge.changeType === 'removed' && edge.base) {
      removedEdges.push(edge.base);
      const owners = new Set(
        [edge.base.sourceRef, edge.base.targetRef].map((id) =>
          removalContext(id, true),
        ),
      );
      owners.forEach((id) => {
        if (id) countRemoval(id, 'edges');
      });
    }
    for (const relationship of [edge.base, edge.target]) {
      if (!relationship) continue;
      for (const id of [relationship.sourceRef, relationship.targetRef])
        if (!marks.has(id)) marks.set(id, 'modified');
    }
  }
  return { marks, edgeMarks, removedEdges, contextRemovals };
};

const idsWith = (marks: ModelOverlay['marks'], change: OverlayChange) =>
  [...marks].filter(([, kind]) => kind === change).map(([id]) => id);

export const usePatchReview = (
  session: ModelSession,
): PatchReviewController => {
  const pending = useSyncExternalStore(
    session.subscribe,
    session.getPendingReview,
  );

  const review = useMemo<PatchReview | null>(() => {
    if (pending === null) {
      return null;
    }

    const diff = diffDomainModels(pending.before, pending.after);
    const overlay = overlayFor(diff, pending.before, pending.after);

    return {
      turnId: pending.turnId,
      transactions: pending.transactions,
      focusNodeId: pending.focusNodeId,
      businessChanges: describeBusinessChanges(diff, pending.after),
      counts: diff.summary,
      addedIds: idsWith(overlay.marks, 'added'),
      removedIds: idsWith(overlay.marks, 'removed'),
      modifiedIds: idsWith(overlay.marks, 'modified'),
      addedEdgeIds: idsWith(overlay.edgeMarks, 'added'),
      removedEdgeIds: idsWith(overlay.edgeMarks, 'removed'),
      modifiedEdgeIds: idsWith(overlay.edgeMarks, 'modified'),
      overlay,
      revertable: session.getDocument() === pending.after,
    };
  }, [pending, session]);

  const hasPending = useCallback(
    () => session.getPendingReview() !== null,
    [session],
  );
  return {
    review,
    hasPending,
    accept: session.acceptReview,
    revert: session.revertReview,
  };
};
