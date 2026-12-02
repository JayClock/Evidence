import { freeze } from 'immer';
import {
  type DomainModelDocument,
  type ValidationResult,
  strictValidateDomainModel,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import { ModelMutationError } from '../mutations/errors.js';
import { executeOperator } from '../operators/execute.js';
import type {
  DualChannelOperatorName,
  DualOperatorCommand,
  OperatorResultFor,
} from '../operators/registry.js';
import { applyModelPatches } from './jsonPatches.js';
import type {
  CommittedOperatorTransaction,
  ModelTransaction,
} from './transactions.js';
import type { ModelSelection, ModelSessionEvent } from './types.js';

export interface ModelSessionOptions {
  document: DomainModelDocument;
  historyLimit?: number;
}

export interface OperatorDispatchResult<TName extends DualChannelOperatorName> {
  readonly result: OperatorResultFor<TName>;
  readonly document: DomainModelDocument;
  readonly transaction: ModelTransaction<'ui'> | null;
}

interface ModelReviewTurn {
  readonly turnId: string;
  readonly focusNodeId?: string;
}

export interface PendingModelReview extends ModelReviewTurn {
  readonly before: DomainModelDocument;
  readonly after: DomainModelDocument;
  readonly transactions: readonly [ModelTransaction, ...ModelTransaction[]];
}

export interface ModelSession {
  getDocument(): DomainModelDocument;
  getGraph(): DomainGraph;
  getSelection(): ModelSelection;
  validate(): ValidationResult;
  canUndo(): boolean;
  canRedo(): boolean;
  dispatch<TName extends DualChannelOperatorName>(
    command: DualOperatorCommand<TName>,
    options?: { rationale?: string; review?: ModelReviewTurn },
  ): OperatorDispatchResult<TName>;
  /** Suspend local writes while an external writer owns the document. Selection remains local. */
  isDocumentLocked(): boolean;
  lockDocument(): () => void;
  /** Replay an external transaction against the live revision, optionally staging it for review. */
  applyCommittedTransaction(
    transaction: CommittedOperatorTransaction,
    review?: ModelReviewTurn,
  ): void;
  getPendingReview(): PendingModelReview | null;
  acceptReview(): boolean;
  revertReview(): boolean;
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
  const requestedLimit = options.historyLimit ?? 100;
  const historyLimit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.floor(requestedLimit))
    : 100;
  const listeners = new Set<(event: ModelSessionEvent) => void>();
  let document = freeze(options.document, true);
  let graph: DomainGraph | undefined;
  let selection: ModelSelection = { kind: 'none' };
  type HistoryEntry = PendingModelReview['transactions'];
  let undoStack: HistoryEntry[] = [];
  let redoStack: HistoryEntry[] = [];
  let pendingReview: PendingModelReview | null = null;
  let writeLocks = 0;
  const assertWritable = () => {
    if (writeLocks !== 0)
      throw new Error('AI 正在编辑模型，请先结束本轮访谈。');
  };
  const assertReviewTurn = (turn?: ModelReviewTurn) => {
    if (pendingReview && pendingReview.turnId !== turn?.turnId)
      throw new Error('请先完成当前修改复核。');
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
    document = next;
    graph = undefined;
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
  const emitChange = (
    action: 'commit' | 'undo' | 'redo',
    entry: HistoryEntry,
  ) => {
    emit(
      entry.length === 1
        ? { type: 'document-changed', action, transaction: entry[0] }
        : { type: 'document-changed', action, transactions: entry },
    );
    emitHistory();
  };
  const commit = (next: DomainModelDocument, entry: HistoryEntry): void => {
    undoStack.push(entry);
    if (undoStack.length > historyLimit) undoStack.shift();
    redoStack = [];
    if (next !== document) updateDocument(next);
    emitChange('commit', entry);
  };
  const record = (
    next: DomainModelDocument,
    transaction: ModelTransaction,
    turn?: ModelReviewTurn,
  ): void => {
    const entry = freeze(transaction, true);
    if (!turn) return commit(next, [entry]);
    const previous = pendingReview;
    pendingReview = {
      turnId: turn.turnId,
      focusNodeId: previous?.focusNodeId ?? turn.focusNodeId,
      before: previous?.before ?? document,
      after: next,
      transactions: previous ? [...previous.transactions, entry] : [entry],
    };
    updateDocument(next);
    emit({ type: 'document-changed', action: 'stage', transaction: entry });
  };
  const dispatch = <TName extends DualChannelOperatorName>(
    command: DualOperatorCommand<TName>,
    options?: { rationale?: string; review?: ModelReviewTurn },
  ): OperatorDispatchResult<TName> => {
    assertWritable();
    assertReviewTurn(options?.review);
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
    } = executeOperator<TName>(document, command, { source: 'ui' });
    if (!patches.length) return { result, document, transaction: null };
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
    record(next, transaction, options?.review);
    return { result, document: next, transaction };
  };
  const travel = (undo: boolean): boolean => {
    if (writeLocks !== 0 || pendingReview) return false;
    const entry = (undo ? undoStack : redoStack).at(-1);
    if (!entry) return false;
    let next = document;
    for (const transaction of undo ? [...entry].reverse() : entry) {
      next = applyModelPatches(
        next,
        undo ? transaction.inversePatches : transaction.patches,
      );
    }
    if (undo) {
      undoStack.pop();
      redoStack.push(entry);
    } else {
      redoStack.pop();
      undoStack.push(entry);
    }
    updateDocument(next);
    emitChange(undo ? 'undo' : 'redo', entry);
    return true;
  };
  return {
    getDocument: () => document,
    getGraph,
    getSelection: () => selection,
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
    applyCommittedTransaction: (transaction, review) => {
      if (transaction.source !== 'agent' && transaction.source !== 'mcp')
        throw new ModelMutationError(
          'operator.channelForbidden',
          '仅可回放已提交的外部事务。',
        );
      assertReviewTurn(review);
      if (!transaction.patches.length) return;
      const next = applyModelPatches(document, transaction.patches);
      record(next, structuredClone(transaction), review);
    },
    getPendingReview: () => pendingReview,
    acceptReview: () => {
      if (
        writeLocks !== 0 ||
        !pendingReview ||
        document !== pendingReview.after
      )
        return false;
      const { transactions } = pendingReview;
      pendingReview = null;
      commit(document, transactions);
      return true;
    },
    revertReview: () => {
      if (
        writeLocks !== 0 ||
        !pendingReview ||
        document !== pendingReview.after
      )
        return false;
      const { before } = pendingReview;
      pendingReview = null;
      updateDocument(before);
      emit({ type: 'document-changed', action: 'revert-review' });
      return true;
    },
    undo: () => travel(true),
    redo: () => travel(false),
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
        document.relationships.some((edge) => edge.id === edgeId)
          ? { kind: 'relationship', edgeId }
          : { kind: 'none' },
      ),
    selectAttribute: (id, attribute) => selectEntities([id], id, attribute),
    clearSelection: () => setSelection({ kind: 'none' }),
    reloadDocument: (next) => {
      assertWritable();
      assertReviewTurn();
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
