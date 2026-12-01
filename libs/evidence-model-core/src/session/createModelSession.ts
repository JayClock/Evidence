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

export interface ModelSession {
  getDocument(): DomainModelDocument;
  getGraph(): DomainGraph;
  getSelection(): ModelSelection;
  validate(): ValidationResult;
  canUndo(): boolean;
  canRedo(): boolean;
  dispatch<TName extends DualChannelOperatorName>(
    command: DualOperatorCommand<TName>,
    options?: { rationale?: string },
  ): OperatorDispatchResult<TName>;
  /** Suspend local writes while an external writer owns the document. Selection remains local. */
  isDocumentLocked(): boolean;
  lockDocument(): () => void;
  /** Replay an external transaction already committed against the live revision. */
  applyCommittedTransaction(transaction: CommittedOperatorTransaction): void;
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
  let undoStack: ModelTransaction[] = [];
  let redoStack: ModelTransaction[] = [];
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
  const record = (
    next: DomainModelDocument,
    transaction: ModelTransaction,
  ): void => {
    undoStack.push(freeze(transaction, true));
    if (undoStack.length > historyLimit) undoStack.shift();
    redoStack = [];
    updateDocument(next);
    emit({ type: 'document-changed', action: 'commit', transaction });
    emitHistory();
  };
  const dispatch = <TName extends DualChannelOperatorName>(
    command: DualOperatorCommand<TName>,
    options?: { rationale?: string },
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
    };
    record(next, transaction);
    return { result, document: next, transaction };
  };
  const travel = (undo: boolean): boolean => {
    if (writeLocks !== 0) return false;
    const entry = (undo ? undoStack : redoStack).at(-1);
    if (!entry) return false;
    const next = applyModelPatches(
      document,
      undo ? entry.inversePatches : entry.patches,
    );
    if (undo) {
      undoStack.pop();
      redoStack.push(entry);
    } else {
      redoStack.pop();
      undoStack.push(entry);
    }
    updateDocument(next);
    emit({
      type: 'document-changed',
      action: undo ? 'undo' : 'redo',
      transaction: entry,
    });
    emitHistory();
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
    applyCommittedTransaction: (transaction) => {
      if (transaction.source !== 'agent' && transaction.source !== 'mcp')
        throw new ModelMutationError(
          'operator.channelForbidden',
          '仅可回放已提交的外部事务。',
        );
      if (!transaction.patches.length) return;
      const next = applyModelPatches(document, transaction.patches);
      record(next, structuredClone(transaction));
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
