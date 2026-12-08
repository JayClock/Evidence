import { ownerContextOf, isContextEntity } from '@evidence-poc/evidence-schema';
import { useMemo, useSyncExternalStore } from 'react';

import {
  createDomainGraph,
  diffDomainModels,
  type DomainGraph,
  type ModelDiff,
} from '@evidence-poc/evidence-model-core';
import {
  detectStoryDrift,
  type StoryDriftItem,
} from '@evidence-poc/evidence-fulfillment';
import type {
  ModelSession,
  ModelTransaction,
} from '@evidence-poc/evidence-model-session';
import type { RelationshipAST } from '@evidence-poc/evidence-schema';

import type {
  ModelOverlay,
  OverlayChange,
} from '@evidence-poc/desktop-contracts/canvas';
import {
  describeBusinessChanges,
  type PatchBusinessChange,
} from './patchBusinessChanges';

/** Net changes and ordered operator steps for one pending turn. */
export interface PatchReview {
  readonly turnId: string;
  readonly transactions: readonly [ModelTransaction, ...ModelTransaction[]];
  readonly focusNodeId?: string;
  readonly businessChanges: readonly PatchBusinessChange[];
  readonly storyDrifts: readonly StoryDriftItem[];
  readonly counts: Pick<
    ModelDiff['summary'],
    'addedCount' | 'removedCount' | 'modifiedCount' | 'keyDataChangedCount'
  >;
  readonly addedIds: readonly string[];
  readonly removedIds: readonly string[];
  readonly modifiedIds: readonly string[];
  readonly addedEdgeIds: readonly string[];
  readonly removedEdgeIds: readonly string[];
  readonly modifiedEdgeIds: readonly string[];
  /** Net added and modified entities, independent of canvas highlight marks. */
  readonly changedNodeIds: readonly string[];
  readonly labels: ReadonlyMap<string, string>;
  readonly removedLocations: ReadonlyMap<string, string>;
  /** Rings the canvas draws so the change is visible where it happened. */
  readonly overlay: ModelOverlay;
  readonly revertable: boolean;
}

export interface PatchReviewController {
  review: PatchReview | null;
  /** Commits the turn to history and closes the review. */
  accept: () => boolean;
  /** Restores the snapshot from before the turn. */
  revert: () => void;
}

const overlayFor = (
  diff: ModelDiff,
  before: DomainGraph,
  after: DomainGraph,
) => {
  const marks = new Map<string, OverlayChange>();
  const edgeMarks = new Map<string, OverlayChange>();
  const removedEdges: RelationshipAST[] = [];
  const contextRemovals = new Map<string, { nodes: number; edges: number }>();
  const removedLocations = new Map<string, string>();
  const removalContext = (id: string, includeSelf = false) => {
    const entity = before.getEntity(id);
    if (!entity) return undefined;
    const owner =
      !includeSelf && isContextEntity(entity)
        ? undefined
        : ownerContextOf(entity);
    return owner && isContextEntity(after.getEntity(owner)) ? owner : undefined;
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
      const owner = removalContext(entity.id);
      if (owner) {
        countRemoval(owner, 'nodes');
        removedLocations.set(entity.id, owner);
      }
    }
  }

  for (const edge of diff.relationships) {
    if (edge.changeType === 'unchanged') continue;
    edgeMarks.set(edge.id, edge.changeType);
    if (edge.changeType === 'removed' && edge.base) {
      removedEdges.push(edge.base);
      const endpoints = [edge.base.sourceRef, edge.base.targetRef];
      const owners = new Set(
        endpoints.flatMap((id) => removalContext(id, true) ?? []),
      );
      for (const id of owners) countRemoval(id, 'edges');
      const location =
        owners.values().next().value ??
        endpoints.find((id) => after.getEntity(id));
      if (location) removedLocations.set(edge.id, location);
    }
    for (const relationship of [edge.base, edge.target]) {
      if (!relationship) continue;
      for (const id of [relationship.sourceRef, relationship.targetRef])
        if (!marks.has(id)) marks.set(id, 'modified');
    }
  }
  const overlay: ModelOverlay = {
    marks,
    edgeMarks,
    removedEdges,
    contextRemovals,
  };
  return { overlay, removedLocations };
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
    const { overlay, removedLocations } = overlayFor(
      diff,
      createDomainGraph(pending.before),
      session.getGraph(),
    );

    const labels = new Map<string, string>();
    for (const doc of [pending.before, pending.after]) {
      for (const item of [...doc.entities, ...doc.relationships])
        labels.set(item.id, item.label);
    }
    return {
      labels,
      turnId: pending.turnId,
      transactions: pending.transactions,
      focusNodeId: pending.focusNodeId,
      businessChanges: describeBusinessChanges(diff, pending.after),
      storyDrifts: detectStoryDrift(pending.before, pending.after, diff),
      counts: diff.summary,
      addedIds: idsWith(overlay.marks, 'added'),
      removedIds: idsWith(overlay.marks, 'removed'),
      modifiedIds: idsWith(overlay.marks, 'modified'),
      addedEdgeIds: idsWith(overlay.edgeMarks, 'added'),
      removedEdgeIds: idsWith(overlay.edgeMarks, 'removed'),
      modifiedEdgeIds: idsWith(overlay.edgeMarks, 'modified'),
      changedNodeIds: [...diff.contexts, ...diff.entities]
        .filter(
          ({ changeType }) =>
            changeType === 'added' || changeType === 'modified',
        )
        .map(({ id }) => id),
      removedLocations,
      overlay,
      revertable: session.getDocument() === pending.after,
    };
  }, [pending, session]);

  return {
    review,
    accept: session.acceptReview,
    revert: session.revertReview,
  };
};
