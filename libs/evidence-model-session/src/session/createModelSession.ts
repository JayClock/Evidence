import { freeze } from 'immer';
import {
  type DomainModelDocument,
  type ValidationResult,
  strictValidateDomainModel,
  equalJsonData,
} from '@evidence/schema';
import { createDomainGraph, type DomainGraph } from '@evidence/model-core';
import { ModelMutationError } from '../mutations/errors.js';
import { executeOperator } from '../operators/execute.js';
import type {
  ModelOperatorName,
  OperatorCommand,
  OperatorResultFor,
} from '../operators/registry.js';
import { documentChanges } from './documentChanges.js';
import { applyModelPatches } from './jsonPatches.js';
import {
  modelOperatorLabel,
  type CommittedOperatorTransaction,
  type ModelTransaction,
} from './transactions.js';
import type { ModelSelection, ModelSessionEvent } from './types.js';

export interface ModelSessionOptions {
  document: DomainModelDocument;
  historyLimit?: number;
  maintainReads?: import('../operators/execute.js').MaintainReads;
}

export interface OperatorDispatchResult<TName extends ModelOperatorName> {
  readonly result: OperatorResultFor<TName>;
  readonly document: DomainModelDocument;
  readonly transaction: ModelTransaction<'ui'> | null;
}

interface ModelTurn {
  readonly turnId: string;
  readonly focusNodeId?: string;
}

export interface TurnCheckpoint extends ModelTurn {
  readonly beforeDocument: DomainModelDocument;
  readonly afterDocument: DomainModelDocument;
  readonly transactions: readonly ModelTransaction[];
  readonly summary: string;
  readonly changes: ReturnType<typeof documentChanges>;
  readonly createdAt: number;
  readonly restoredTurnId?: string;
}

interface HistoryEntry {
  readonly before: DomainModelDocument;
  readonly after: DomainModelDocument;
  readonly transactions: readonly ModelTransaction[];
  readonly checkpoint?: TurnCheckpoint;
}

export interface ModelSession {
  getDocument(): DomainModelDocument;
  getGraph(): DomainGraph;
  getSelection(): ModelSelection;
  validate(): ValidationResult;
  canUndo(): boolean;
  canRedo(): boolean;
  dispatch<TName extends ModelOperatorName>(
    command: OperatorCommand<TName>,
    options?: {
      rationale?: string;
      beforeCommit?: (document: DomainModelDocument) => void;
    },
  ): OperatorDispatchResult<TName>;
  /** Suspend local writes while an external writer owns the document. Selection remains local. */
  isDocumentLocked(): boolean;
  lockDocument(): () => void;
  /** Replay a committed external write against the live revision. */
  applyCommittedTransaction(
    transaction: CommittedOperatorTransaction,
    turn?: ModelTurn,
  ): void;
  /** Replay a batch and extend the checkpoint for a continuing turn. */
  applyCommittedTurn(
    transactions: readonly CommittedOperatorTransaction[],
    turn: ModelTurn,
  ): void;
  syncReads(readStories: DomainModelDocument['readStories']): void;
  captureCheckpoint(turnId: string): void;
  getCheckpoints(): readonly TurnCheckpoint[];
  restoreCheckpoint(turnId: string, position?: 'before' | 'after'): boolean;
  undo(): boolean;
  redo(): boolean;
  select(nodeId: string | null): void;
  selectNodes(nodeIds: readonly string[], primaryId?: string): void;
  toggleSelectNode(nodeId: string): void;
  selectEdge(edgeId: string): void;
  selectAttribute(nodeId: string, attributeName: string | null): void;
  clearSelection(): void;
  /** Adopt an external snapshot and discard the previous document's history. */
  reloadDocument(document: DomainModelDocument): void;
  subscribe(listener: (event: ModelSessionEvent) => void): () => void;
}

export function createModelSession(options: ModelSessionOptions): ModelSession {
  const { maintainReads } = options;
  const requestedLimit = options.historyLimit ?? 100;
  const historyLimit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.floor(requestedLimit))
    : 100;
  const listeners = new Set<(event: ModelSessionEvent) => void>();
  let document = freeze(options.document, true);
  let graph: DomainGraph | undefined;

  let undoStack: HistoryEntry[] = [];
  let redoStack: HistoryEntry[] = [];
  let checkpoints: readonly TurnCheckpoint[] = [];
  let localReviewCount = 0;
  let restoreCount = 0;
  let writeLocks = 0;
  const assertWritable = () => {
    if (writeLocks !== 0)
      throw new Error('AI 正在编辑模型，请先结束本轮访谈。');
  };
  const emit = (event: ModelSessionEvent): void => {
    for (const listener of listeners) listener(event);
  };
  const emitHistory = (): void =>
    emit({
      type: 'history-changed',
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
    });
  const getGraph = () => (graph ??= createDomainGraph(document));
  const selection = createModelSelection(getGraph, emit);
  const updateDocument = (next: DomainModelDocument) => {
    document = next;
    graph = undefined;
    selection.reconcile(next);
  };
  const emitChange = (
    action: 'commit' | 'undo' | 'redo',
    { transactions, checkpoint }: HistoryEntry,
  ) => {
    emit({
      type: 'document-changed',
      action,
      ...(transactions.length === 1
        ? { transaction: transactions[0] }
        : { transactions }),
      ...(checkpoint && { checkpoint }),
    });
    emitHistory();
  };
  const commit = (entry: HistoryEntry, extendTurn = false): void => {
    if (extendTurn) undoStack[undoStack.length - 1] = entry;
    else {
      undoStack.push(entry);
      if (undoStack.length > historyLimit) undoStack.shift();
    }
    redoStack = [];
    if (entry.checkpoint)
      checkpoints = [
        ...(extendTurn ? checkpoints.slice(0, -1) : checkpoints),
        entry.checkpoint,
      ].slice(-historyLimit);
    updateDocument(entry.after);
    emitChange('commit', entry);
  };
  const writeCheckpoint = (
    next: DomainModelDocument,
    transactions: readonly ModelTransaction[],
    turn: ModelTurn,
    summary: string,
    {
      restoredTurnId,
      previous,
    }: {
      restoredTurnId?: string;
      previous?: TurnCheckpoint;
    } = {},
  ) => {
    const before = previous?.beforeDocument ?? document;
    const focusNodeId = turn.focusNodeId ?? previous?.focusNodeId;
    const edits = previous
      ? [...previous.transactions, ...transactions]
      : transactions;
    const checkpoint = freeze(
      {
        ...turn,
        ...(focusNodeId !== undefined && { focusNodeId }),
        beforeDocument: before,
        afterDocument: next,
        transactions: edits,
        summary,
        changes: documentChanges(before, next),
        createdAt: previous?.createdAt ?? Date.now(),
        ...(restoredTurnId && { restoredTurnId }),
      },
      true,
    );
    commit(
      { before, after: next, transactions: edits, checkpoint },
      !!previous,
    );
  };
  const apply = (
    transactions: readonly CommittedOperatorTransaction[],
    turn?: ModelTurn,
  ) => {
    let next = document;
    const edits = [];
    for (const transaction of transactions) {
      if (transaction.source !== 'agent' && transaction.source !== 'mcp')
        throw new ModelMutationError(
          'transaction.invalidSource',
          '仅可回放已提交的外部事务。',
        );
      if (!transaction.patches.length) continue;
      next = applyModelPatches(next, transaction.patches);
      edits.push(freeze(structuredClone(transaction), true));
    }
    if (!edits.length) return;
    if (turn) {
      const latest = checkpoints.at(-1);
      const previous =
        latest?.turnId === turn.turnId &&
        undoStack.at(-1)?.checkpoint === latest
          ? latest
          : undefined;
      writeCheckpoint(
        next,
        edits,
        turn,
        modelOperatorLabel(edits.at(-1)!.operator),
        { previous },
      );
    } else commit({ before: document, after: next, transactions: edits });
  };
  const dispatch = <TName extends ModelOperatorName>(
    command: OperatorCommand<TName>,
    options?: {
      rationale?: string;
      beforeCommit?: (document: DomainModelDocument) => void;
    },
  ): OperatorDispatchResult<TName> => {
    assertWritable();
    const {
      operator,
      rationale,
      result,
      document: next,
      patches,
      inversePatches,
      affectedIds,
      createdIds,
      createdEntities,
    } = executeOperator<TName>(document, command, maintainReads);
    if (!patches.length) return { result, document, transaction: null };
    options?.beforeCommit?.(next);
    const transaction: ModelTransaction<'ui'> = {
      operator,
      source: 'ui',
      rationale: options?.rationale?.trim() || rationale,
      patches,
      inversePatches,
      affectedIds,
      createdIds,
      createdEntities,
    };
    if (
      operator === 'resolve_assumptions' ||
      operator === 'review_dispute' ||
      operator === 'rename_ubiquitous_term'
    )
      writeCheckpoint(
        next,
        [freeze(transaction, true)],
        { turnId: `review:${++localReviewCount}` },
        rationale,
      );
    else
      commit({
        before: document,
        after: next,
        transactions: [freeze(transaction, true)],
      });
    return { result, document: next, transaction };
  };
  const travel = (undo: boolean): boolean => {
    if (writeLocks !== 0) return false;
    const entry = (undo ? undoStack : redoStack).at(-1);
    if (!entry) return false;
    if (undo) {
      undoStack.pop();
      redoStack.push(entry);
    } else {
      redoStack.pop();
      undoStack.push(entry);
    }
    updateDocument(undo ? entry.before : entry.after);
    emitChange(undo ? 'undo' : 'redo', entry);
    return true;
  };
  return {
    syncReads(readStories) {
      assertWritable();
      if (!equalJsonData(document.readStories, readStories))
        commit({
          before: document,
          after: freeze({ ...document, readStories }, true),
          transactions: [],
        });
    },
    getDocument: () => document,
    getGraph,
    ...selection.actions,
    validate: () => strictValidateDomainModel(document),
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    dispatch,
    isDocumentLocked: () => writeLocks !== 0,
    lockDocument: () => {
      writeLocks++;
      if (writeLocks === 1)
        emit({ type: 'document-lock-changed', locked: true });
      let held = true;
      return () => {
        if (!held) return;
        held = false;
        writeLocks--;
        if (writeLocks === 0)
          emit({ type: 'document-lock-changed', locked: false });
      };
    },
    applyCommittedTransaction: (transaction, turn) =>
      apply([transaction], turn),
    applyCommittedTurn: apply,
    captureCheckpoint(turnId) {
      assertWritable();
      if (checkpoints.some((entry) => entry.turnId === turnId))
        throw new Error('Duplicate checkpoint');
      checkpoints = [
        ...checkpoints,
        {
          turnId,
          beforeDocument: document,
          afterDocument: document,
          transactions: [],
          summary: 'Checkpoint',
          createdAt: Date.now(),
          changes: documentChanges(document, document),
        },
      ].slice(-historyLimit);
    },
    getCheckpoints: () => checkpoints,
    restoreCheckpoint: (turnId, position = 'before') => {
      if (writeLocks !== 0) return false;
      const target = checkpoints.find((entry) => entry.turnId === turnId);
      if (!target) return false;
      const next =
        position === 'before' ? target.beforeDocument : target.afterDocument;
      if (equalJsonData(next, document)) return false;
      writeCheckpoint(
        next,
        [],
        { turnId: `restore:${++restoreCount}` },
        position === 'before'
          ? `撤回 · ${target.summary}`
          : `恢复 · ${target.summary}`,
        { restoredTurnId: position === 'before' ? turnId : undefined },
      );
      return true;
    },
    undo: () => travel(true),
    redo: () => travel(false),
    reloadDocument: (next) => {
      assertWritable();
      checkpoints = [];
      undoStack = [];
      redoStack = [];
      updateDocument(freeze(next, true));
      emit({ type: 'document-changed', action: 'reload' });
      emitHistory();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type SelectionActions = Pick<
  ModelSession,
  | 'getSelection'
  | 'select'
  | 'selectNodes'
  | 'toggleSelectNode'
  | 'selectEdge'
  | 'selectAttribute'
  | 'clearSelection'
>;
export function createModelSelection(
  getGraph: () => DomainGraph,
  emit: (event: ModelSessionEvent) => void,
) {
  let selection: ModelSelection = { kind: 'none' };
  const setSelection = (next: ModelSelection) => {
    selection = next;
    emit({ type: 'selection-changed', selection });
  };
  const selectEntities = (
    ids: readonly string[],
    primary?: string,
    attributeName: string | null = null,
  ) => {
    const nodeIds = [...new Set(ids)].filter(
      (id) => getGraph().getEntity(id) !== undefined,
    );
    const primaryId =
      primary && nodeIds.includes(primary) ? primary : nodeIds[0];
    if (!primaryId) return setSelection({ kind: 'none' });
    setSelection({ kind: 'entities', primaryId, nodeIds, attributeName });
  };
  const updateDocument = (next: DomainModelDocument): void => {
    const current = selection;
    if (
      current.kind === 'relationship' &&
      !next.relationships.some((edge) => edge.id === current.edgeId)
    ) {
      setSelection({ kind: 'none' });
    } else if (current.kind === 'entities') {
      const remaining = new Set(next.entities.map((entity) => entity.id));
      const attributeRemoved =
        current.attributeName !== null &&
        !next.entities
          .find((entity) => entity.id === current.primaryId)
          ?.attributes?.some((attr) => attr.name === current.attributeName);
      if (attributeRemoved || current.nodeIds.some((id) => !remaining.has(id)))
        selectEntities(
          current.nodeIds,
          current.primaryId,
          attributeRemoved ? null : current.attributeName,
        );
    }
  };
  const actions: SelectionActions = {
    getSelection: () => selection,
    select: (id) => selectEntities(id === null ? [] : [id]),
    selectNodes: selectEntities,
    toggleSelectNode: (id) => {
      if (selection.kind !== 'entities') return selectEntities([id]);
      const ids = selection.nodeIds;
      selectEntities(
        ids.includes(id) ? ids.filter((node) => node !== id) : [...ids, id],
        selection.primaryId,
      );
    },
    selectEdge: (edgeId) =>
      setSelection(
        getGraph().document.relationships.some((edge) => edge.id === edgeId)
          ? { kind: 'relationship', edgeId }
          : { kind: 'none' },
      ),
    selectAttribute: (id, attribute) => selectEntities([id], id, attribute),
    clearSelection: () => setSelection({ kind: 'none' }),
  };
  return { actions, reconcile: updateDocument };
}
