import type { FlowScenarioTrace } from '@evidence/model-core';
import { freeze } from 'immer';
import { createDomainGraph, type DomainGraph } from '@evidence/model-core';
import {
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import type { ModelSessionEvent } from './types.js';
import {
  type ModelSession,
  type TurnCheckpoint,
} from './createModelSession.js';
import {
  createModelSelection,
  type SelectionActions,
} from './modelSelection.js';
import type {
  analyzeStoryDeleteImpact,
  StoryDeleteOptions,
} from '../mutations/storyCascadeGc.js';
import type { OperatorCommand } from '../operators/registry.js';

export type EditorView = SelectionActions &
  Pick<
    ModelSession,
    | 'getDocument'
    | 'getGraph'
    | 'getCheckpoints'
    | 'validate'
    | 'canUndo'
    | 'canRedo'
    | 'isDocumentLocked'
    | 'subscribe'
  >;
/** A window can request an edit but cannot apply it. */
export type EditorClient = EditorView & {
  deleteImpact: (
    storyId: string,
    options: StoryDeleteOptions,
  ) => Promise<ReturnType<typeof analyzeStoryDeleteImpact>>;
  requestEdit: (
    command: OperatorCommand,
    options?: { expectedRevision: number },
  ) => Promise<boolean>;
  undo: () => Promise<boolean>;
  redo: () => Promise<boolean>;
  restoreCheckpoint: (
    checkpointId: string,
    position?: 'before' | 'after',
  ) => Promise<boolean>;
  revision: () => number;
};
export interface EditorSnapshot {
  flows?: readonly FlowScenarioTrace[];
  revision: number;
  persistedRevision: number;
  seq: number;
  sourceDigest: string;
  document: DomainModelDocument;
  canUndo: boolean;
  canRedo: boolean;
  checkpoints: readonly TurnCheckpoint[];
  currentCheckpointId?: string;
}
export type EditorIntent =
  | { method: 'model.apply'; command: OperatorCommand }
  | { method: 'model.undo' | 'model.redo' }
  | {
      method: 'checkpoint.restore';
      checkpointId: string;
      position: 'before' | 'after';
    };
export interface EditorPort {
  snapshot: () => Promise<EditorSnapshot>;
  submit: (
    intent: EditorIntent,
    expectedRevision: number,
    operationId: string,
  ) => Promise<{ revision: number }>;
}
/** Holds only server-issued snapshots. Focus and selection are local to this window. */
export function createEditorProjection(
  initial: EditorSnapshot,
  port: EditorPort,
) {
  const listeners = new Set<(event: ModelSessionEvent) => void>();
  const emit = (event: ModelSessionEvent) => {
    for (const listener of listeners) listener(event);
  };
  let state = initial,
    graph: DomainGraph | undefined,
    disposed = false,
    locked = false;
  let pending = Promise.resolve();
  const getGraph = () => (graph ??= createDomainGraph(state.document));
  const selection = createModelSelection(getGraph, emit);
  function normalize(snapshot: EditorSnapshot) {
    const document = freeze(snapshot.document, true);
    if (snapshot.flows) freeze(snapshot.flows, true);
    return {
      ...snapshot,
      document,
      checkpoints: freeze(
        snapshot.checkpoints.map((cp) =>
          cp.turnId === snapshot.currentCheckpointId
            ? { ...cp, afterDocument: document }
            : cp,
        ),
        true,
      ),
    };
  }
  state = normalize(initial);
  function adopt(
    next: EditorSnapshot,
    action: 'commit' | 'undo' | 'redo' | 'reload',
  ) {
    if (
      disposed ||
      next.seq < state.seq ||
      next.revision < state.revision ||
      next.persistedRevision < state.persistedRevision
    )
      return;
    const changed = next.revision !== state.revision;
    if (!changed) {
      state = {
        ...state,
        seq: next.seq,
        persistedRevision: next.persistedRevision,
        sourceDigest: next.sourceDigest,
      };
      return;
    }
    state = normalize(next);
    graph = undefined;
    selection.reconcile(next.document);
    const checkpoint = state.checkpoints.at(-1);
    if (action === 'reload') emit({ type: 'document-changed', action });
    else
      emit({
        type: 'document-changed',
        action,
        transactions: [],
        ...(checkpoint?.afterDocument === state.document && { checkpoint }),
      });
    emit({
      type: 'history-changed',
      canUndo: state.canUndo,
      canRedo: state.canRedo,
    });
  }
  const view: EditorView = {
    ...selection.actions,
    getDocument: () => state.document,
    getGraph,
    validate: () => strictValidateDomainModel(state.document),
    canUndo: () => state.canUndo,
    canRedo: () => state.canRedo,
    getCheckpoints: () => state.checkpoints,
    isDocumentLocked: () => locked || disposed,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  const refresh = async () => adopt(await port.snapshot(), 'reload');
  const enqueue = <T>(run: () => Promise<T>) => {
    const result = pending.then(run);
    pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
  return {
    view,
    state: () => state,
    replaceBinding(snapshot: EditorSnapshot) {
      if (!locked || disposed) throw Error('EDITOR_UNAVAILABLE');
      state = normalize(snapshot);
      graph = undefined;
      selection.reconcile(snapshot.document);
      emit({ type: 'document-changed', action: 'reload' });
      emit({
        type: 'history-changed',
        canUndo: snapshot.canUndo,
        canRedo: snapshot.canRedo,
      });
    },
    refresh,
    drain: () => pending,
    notify(seq: number, revision: number) {
      return enqueue(async () => {
        if (disposed || seq <= state.seq) return;
        if (seq !== state.seq + 1 || revision > state.revision) await refresh();
        else state = { ...state, seq };
      });
    },
    submit(intent: EditorIntent, expectedRevision?: number) {
      if (locked || disposed)
        return Promise.reject(Error('EDITOR_UNAVAILABLE'));
      const command = structuredClone(intent);
      return enqueue(async () => {
        if (disposed) throw Error('SESSION_CLOSED');
        const expected = expectedRevision ?? state.revision;
        if (state.revision !== expected) throw Error('REVISION_CONFLICT');
        try {
          const receipt = await port.submit(
            command,
            expected,
            crypto.randomUUID(),
          );
          if (receipt.revision === expected) return false;
          const snapshot = await port.snapshot();
          if (snapshot.revision < receipt.revision)
            throw Error('STALE_SNAPSHOT');
          adopt(
            snapshot,
            command.method === 'model.undo'
              ? 'undo'
              : command.method === 'model.redo'
                ? 'redo'
                : 'commit',
          );
          return true;
        } catch (error) {
          await refresh().catch(() => undefined);
          throw error;
        }
      });
    },
    setLocked(value: boolean) {
      if (value !== locked) {
        locked = value;
        emit({ type: 'document-lock-changed', locked });
      }
    },
    dispose() {
      disposed = true;
      listeners.clear();
    },
  };
}
