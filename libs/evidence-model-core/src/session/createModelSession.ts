import { applyPatches, produceWithPatches } from 'immer';
import {
  type DomainModelDocument,
  type JsonPatchOperation,
  type ValidationResult,
  strictValidateDomainModel,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import { applyJsonPatchMutator, applyModelPatches } from './jsonPatches.js';
import { snapshotRecipeResult } from './recipeResult.js';
import type {
  HistoryPatches,
  HistoryEntry,
  ModelRecipe,
  ModelSelection,
  ModelSessionEvent,
} from './types.js';

export interface ModelSessionOptions {
  document: DomainModelDocument;
  historyLimit?: number;
  /** Progressive editing may be incomplete; opt in to reject static FM violations. */
  validateOnDispatch?: boolean;
}

export class ModelSessionValidationError extends Error {
  readonly issues: readonly string[];
  constructor(result: ValidationResult) {
    super(
      `mutation rejected: ${result.issues.length} static FM issue(s); first: ${result.issues[0]?.message ?? 'unknown'}`,
    );
    this.name = 'ModelSessionValidationError';
    this.issues = result.issues.map(
      (issue) => `${issue.path}: ${issue.message}`,
    );
  }
}

export interface ModelSession {
  getDocument(): DomainModelDocument;
  getGraph(): DomainGraph;
  getSelection(): ModelSelection;
  validate(): ValidationResult;
  canUndo(): boolean;
  canRedo(): boolean;
  mutate<TResult>(recipe: ModelRecipe<TResult>, label?: string): TResult;
  applyPatchBatch(patches: readonly JsonPatchOperation[], label?: string): void;
  /** Suspend local writes while an external writer owns the document. Selection remains local. */
  isDocumentLocked(): boolean;
  lockDocument(): () => void;
  applyCommittedPatch(
    patches: readonly JsonPatchOperation[],
    inversePatches: readonly JsonPatchOperation[],
    label: string,
  ): void;
  undo(): boolean;
  redo(): boolean;
  select(nodeId: string | null): void;
  selectNodes(nodeIds: readonly string[], primaryId?: string): void;
  toggleSelectNode(nodeId: string): void;
  selectEdge(edgeId: string): void;
  selectAttribute(nodeId: string, attributeName: string | null): void;
  clearSelection(): void;
  replaceDocument(
    document: DomainModelDocument,
    options?: { resetHistory?: boolean },
  ): void;
  subscribe(listener: (event: ModelSessionEvent) => void): () => void;
}

/** Array shifts are not changes to the shifted objects. Include deleted/renamed
 * identities from before as well as additions from after, plus edge endpoints. */
export const extractAffectedIds = (
  before: DomainModelDocument,
  after: DomainModelDocument,
): readonly string[] => {
  const affected = new Set<string>();
  const previous = new Map(
    [
      ...before.entities,
      ...before.relationships,
      ...before.rules,
      ...before.stories,
    ].map((item) => [item.id, item]),
  );
  const next = new Map(
    [
      ...after.entities,
      ...after.relationships,
      ...after.rules,
      ...after.stories,
    ].map((item) => [item.id, item]),
  );
  for (const [id, item] of [...previous, ...next]) {
    if (previous.get(id) === next.get(id)) continue;
    affected.add(id);
    if (item.type === 'relationship') {
      affected.add(item.sourceRef);
      affected.add(item.targetRef);
    }
  }
  return [...affected];
};

export function createModelSession(options: ModelSessionOptions): ModelSession {
  const requestedLimit = options.historyLimit ?? 100;
  const historyLimit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.floor(requestedLimit))
    : 100;
  const listeners = new Set<(event: ModelSessionEvent) => void>();
  let document = options.document;
  let graph: DomainGraph | undefined;
  let selection: ModelSelection = { kind: 'none' };
  let undoStack: HistoryEntry[] = [];
  let redoStack: HistoryEntry[] = [];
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
  const guard = (next: DomainModelDocument): void => {
    if (options.validateOnDispatch) {
      const validation = strictValidateDomainModel(next);
      if (!validation.valid) throw new ModelSessionValidationError(validation);
    }
  };
  const record = (
    next: DomainModelDocument,
    entry: HistoryPatches & { label: string },
  ): void => {
    if (entry.patches.length === 0) return;
    guard(next);
    const affectedIds = extractAffectedIds(document, next);
    undoStack = [...undoStack, { ...entry, affectedIds }].slice(-historyLimit);
    redoStack = [];
    updateDocument(next);
    emit({ type: 'document-changed', commands: [entry.label], affectedIds });
    emitHistory();
  };
  const mutate = <TResult>(
    recipe: ModelRecipe<TResult>,
    label = 'mutation',
  ): TResult => {
    assertWritable();
    let result!: TResult;
    const [next, patches, inverse] = produceWithPatches(document, (draft) => {
      result = snapshotRecipeResult(recipe(draft));
    });
    record(next, { format: 'immer', patches, inversePatches: inverse, label });
    return result;
  };
  const travel = (undo: boolean): boolean => {
    if (writeLocks !== 0) return false;
    const entry = (undo ? undoStack : redoStack).at(-1);
    if (!entry) return false;
    const next =
      entry.format === 'immer'
        ? applyPatches(document, undo ? entry.inversePatches : entry.patches)
        : applyModelPatches(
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
      commands: [`${undo ? 'undo' : 'redo'}:${entry.label}`],
      affectedIds: entry.affectedIds,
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
    mutate,
    applyPatchBatch: (patches, label = 'batch-patches') => {
      mutate((draft) => applyJsonPatchMutator(draft, patches), label);
    },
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
    applyCommittedPatch: (patches, inversePatches, label) => {
      const next = applyModelPatches(document, patches);
      record(next, {
        format: 'json',
        ...structuredClone({ patches, inversePatches }),
        label,
      });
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
    replaceDocument: (next, opts) => {
      assertWritable();
      if (opts?.resetHistory) {
        undoStack = [];
        redoStack = [];
        const affectedIds = extractAffectedIds(document, next);
        updateDocument(next);
        emit({
          type: 'document-changed',
          commands: ['replace-document'],
          affectedIds,
        });
        emitHistory();
      } else {
        const [replacement, patches, inverse] = produceWithPatches(
          document,
          () => next,
        );
        record(replacement, {
          format: 'immer',
          patches,
          inversePatches: inverse,
          label: 'replace-document',
        });
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
