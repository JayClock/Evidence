import { useCallback, useMemo, useRef, useState } from 'react';

import {
  diffDomainModels,
  type ModelDiff,
  type ModelSession,
  type ModelTransaction,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

import type {
  ModelOverlay,
  OverlayChange,
} from '@evidence-poc/desktop-feature-canvas';
import {
  describeBusinessChanges,
  type PatchBusinessChange,
} from './patchBusinessChanges';

/** Model snapshots around a transaction already committed by the host. */
export interface AppliedPatch {
  transaction: ModelTransaction;
  focusNodeId?: string;
  before: DomainModelDocument;
  after: DomainModelDocument;
}

/** What one applied agent patch changed, kept until the modeler decides. */
export interface PatchReview {
  transaction: ModelTransaction;
  focusNodeId?: string;
  businessChanges: readonly PatchBusinessChange[];
  counts: Pick<
    ModelDiff['summary'],
    'addedCount' | 'removedCount' | 'modifiedCount' | 'keyDataChangedCount'
  >;
  addedIds: readonly string[];
  removedIds: readonly string[];
  modifiedIds: readonly string[];
  /** Rings the canvas draws so the change is visible where it happened. */
  overlay: ModelOverlay;
  /**
   * True while the patched document is still the one on screen.
   *
   * A later human edit or a newer patch makes this false: reverting then would
   * discard work the reviewer did not ask to lose, so the bar offers no undo.
   */
  revertable: boolean;
}

export interface PatchReviewController {
  review: PatchReview | null;
  hasPending: () => boolean;
  /** Records one applied patch as the pending review. */
  record: (patch: AppliedPatch) => void;
  /** Keeps the patch and closes the review. */
  accept: () => void;
  /** Undoes the patch when it is still the newest edit, then closes. */
  revert: () => void;
}

const overlayFor = (diff: ModelDiff): ModelOverlay => {
  const marks = new Map<string, OverlayChange>();

  for (const entity of [...diff.contexts, ...diff.entities]) {
    if (entity.changeType !== 'unchanged') {
      marks.set(entity.id, entity.changeType);
    }
  }

  for (const edge of diff.relationships) {
    if (edge.changeType === 'unchanged') continue;
    for (const relationship of [edge.base, edge.target]) {
      if (!relationship) continue;
      for (const id of [relationship.sourceRef, relationship.targetRef])
        if (!marks.has(id)) marks.set(id, 'modified');
    }
  }
  return { marks };
};

const idsWith = (diff: ModelDiff, change: 'added' | 'removed' | 'modified') =>
  [...diff.contexts, ...diff.entities]
    .filter((entity) => entity.changeType === change)
    .map((entity) => entity.id);

/**
 * Turns an applied patch into a review the modeler can still refuse.
 *
 * The patch is already in the model and in the undo history. The review shows
 * which objects changed and offers undo while this is still the newest edit.
 */
export const usePatchReview = (
  session: ModelSession,
  document: DomainModelDocument,
): PatchReviewController => {
  const [pending, setPending] = useState<AppliedPatch | null>(null);
  const patchedRef = useRef<DomainModelDocument | null>(null);

  const record = useCallback((patch: AppliedPatch) => {
    patchedRef.current = patch.after;
    setPending(patch);
  }, []);

  const accept = useCallback(() => {
    if (session.isDocumentLocked()) return;
    patchedRef.current = null;
    setPending(null);
  }, [session]);

  const revert = useCallback(() => {
    if (session.isDocumentLocked()) return;
    const patched = patchedRef.current;

    patchedRef.current = null;
    setPending(null);

    // Only the newest edit is safe to take back. If anything landed on top, the
    // modeler keeps their work and the bar simply closes.
    if (patched !== null && session.getDocument() === patched) {
      session.undo();
    }
  }, [session]);

  const review = useMemo<PatchReview | null>(() => {
    if (pending === null) {
      return null;
    }

    const diff = diffDomainModels(pending.before, pending.after);
    const addedIds = idsWith(diff, 'added');
    const removedIds = idsWith(diff, 'removed');
    const entityIds = new Set(pending.after.entities.map(({ id }) => id));
    const added = new Set(addedIds);
    const affected = pending.transaction.affectedIds.filter(
      (id) => entityIds.has(id) && !added.has(id),
    );

    return {
      transaction: pending.transaction,
      focusNodeId: pending.focusNodeId,
      businessChanges: describeBusinessChanges(diff, pending.after),
      counts: diff.summary,
      addedIds,
      removedIds,
      modifiedIds: [...new Set([...idsWith(diff, 'modified'), ...affected])],
      overlay: overlayFor(diff),
      revertable: document === pending.after,
    };
  }, [document, pending]);

  const hasPending = useCallback(() => patchedRef.current !== null, []);
  return { review, hasPending, record, accept, revert };
};
