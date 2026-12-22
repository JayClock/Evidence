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
  sessionId?: string;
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
export function createEditorProjection<Port extends EditorPort>(
  initial: EditorSnapshot,
  port: Port,
) {
  const listeners = new Set<(event: ModelSessionEvent) => void>();
  const emit = (event: ModelSessionEvent) => {
    for (const listener of listeners) listener(event);
  };
  let state = normalize(initial),
    graph: DomainGraph | undefined,
    disposed = false,
    locked = false;
  type Binding = {
    port: Port;
    pending: Promise<void>;
    cancelRequests: Set<() => void>;
    connected: boolean;
  };
  const createBinding = (port: Port): Binding => ({
    port,
    pending: Promise.resolve(),
    cancelRequests: new Set(),
    connected: true,
  });
  let binding = createBinding(port);
  const isCurrent = (current: Binding) =>
    current === binding && current.connected;
  const assertCurrent = (current: Binding) => {
    if (!isCurrent(current)) throw Error('SESSION_CLOSED');
  };
  function retireBinding() {
    binding.connected = false;
    for (const cancel of binding.cancelRequests) cancel();
    binding.cancelRequests.clear();
  }
  async function request<T>(current: Binding, run: (port: Port) => Promise<T>) {
    assertCurrent(current);
    const invalidated = Promise.withResolvers<never>();
    const cancel = () => invalidated.reject(Error('SESSION_CLOSED'));
    current.cancelRequests.add(cancel);
    try {
      const execute = async () => run(current.port);
      return await Promise.race([execute(), invalidated.promise]);
    } catch (error) {
      assertCurrent(current);
      throw error;
    } finally {
      current.cancelRequests.delete(cancel);
    }
  }
  const getGraph = () => (graph ??= createDomainGraph(state.document));
  const selection = createModelSelection(getGraph, emit);
  function normalize(snapshot: EditorSnapshot): EditorSnapshot {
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
  function adopt(
    current: Binding,
    next: EditorSnapshot,
    action: 'commit' | 'undo' | 'redo' | 'reload',
  ) {
    if (
      !isCurrent(current) ||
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
    publish(current, normalize(next), action);
  }
  function publish(
    current: Binding,
    next: EditorSnapshot,
    action: 'commit' | 'undo' | 'redo' | 'reload',
  ) {
    state = next;
    graph = undefined;
    selection.reconcile(next.document);
    if (!isCurrent(current)) return;
    const checkpoint = next.checkpoints.at(-1);
    if (action === 'reload') emit({ type: 'document-changed', action });
    else
      emit({
        type: 'document-changed',
        action,
        transactions: [],
        ...(checkpoint?.afterDocument === next.document && { checkpoint }),
      });
    if (isCurrent(current))
      emit({
        type: 'history-changed',
        canUndo: next.canUndo,
        canRedo: next.canRedo,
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
  async function refresh(current: Binding) {
    if (!isCurrent(current)) return;
    try {
      const next = await request(current, (port) => port.snapshot());
      adopt(current, next, 'reload');
    } catch (error) {
      if (isCurrent(current)) throw error;
    }
  }
  const enqueue = <T>(current: Binding, run: () => Promise<T>) => {
    const result = current.pending.then(run);
    current.pending = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  };
  function updateLock(value: boolean) {
    if (value === locked) return;
    locked = value;
    emit({ type: 'document-lock-changed', locked });
  }
  return {
    view,
    state: () => state,
    boundPort: () => binding.port,
    replaceBinding(snapshot: EditorSnapshot, port: Port) {
      if (!locked || disposed) throw Error('EDITOR_UNAVAILABLE');
      const next = normalize(snapshot);
      retireBinding();
      binding = createBinding(port);
      publish(binding, next, 'reload');
    },
    disconnect() {
      retireBinding();
      if (!disposed) updateLock(true);
    },
    refresh: () => refresh(binding),
    drain: () => (binding.connected ? binding.pending : Promise.resolve()),
    async readAtRevision<T>(run: (port: Port, revision: number) => Promise<T>) {
      const current = binding;
      const revision = state.revision;
      const value = await request(current, (port) => run(port, revision));
      assertCurrent(current);
      if (revision !== state.revision) throw Error('REVISION_CONFLICT');
      return value;
    },
    notify(seq: number, revision: number) {
      const current = binding;
      if (!current.connected) return Promise.resolve();
      return enqueue(current, async () => {
        if (!isCurrent(current) || seq <= state.seq) return;
        if (seq !== state.seq + 1 || revision > state.revision)
          await refresh(current);
        else state = { ...state, seq };
      });
    },
    submit(intent: EditorIntent, expectedRevision?: number) {
      if (locked || disposed)
        return Promise.reject(Error('EDITOR_UNAVAILABLE'));
      const current = binding;
      const command = structuredClone(intent);
      return enqueue(current, async () => {
        assertCurrent(current);
        const expected = expectedRevision ?? state.revision;
        if (state.revision !== expected) throw Error('REVISION_CONFLICT');
        try {
          const receipt = await request(current, (port) =>
            port.submit(command, expected, crypto.randomUUID()),
          );
          assertCurrent(current);
          if (receipt.revision === expected) return false;
          const snapshot = await request(current, (port) => port.snapshot());
          assertCurrent(current);
          if (snapshot.revision < receipt.revision)
            throw Error('STALE_SNAPSHOT');
          adopt(
            current,
            snapshot,
            command.method === 'model.undo'
              ? 'undo'
              : command.method === 'model.redo'
                ? 'redo'
                : 'commit',
          );
          assertCurrent(current);
          return true;
        } catch (error) {
          assertCurrent(current);
          await refresh(current).catch(() => undefined);
          assertCurrent(current);
          throw error;
        }
      });
    },
    setLocked(value: boolean) {
      if (binding.connected) updateLock(value);
    },
    dispose() {
      disposed = true;
      retireBinding();
      listeners.clear();
    },
  };
}
