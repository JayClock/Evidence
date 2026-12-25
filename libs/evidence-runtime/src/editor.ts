import {
  resolveEffectiveRoutes,
  buildDeliveryRoutes,
} from '@evidence/api/delivery';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStorySynthesizer } from '@evidence/agent/browser';
import {
  synthesizeReadStories,
  readWorkspaceDeliverableInputs,
} from '@evidence/delivery-pipeline';
import {
  commitModelDirectory,
  ModelSourceChangedError,
  openWorkspace,
  resolveModelDirectorySnapshot,
} from '@evidence/model-io';
import {
  createModelSession,
  type ModelSessionEvent,
  type OperatorCommand,
  type TurnCheckpoint,
} from '@evidence/model-session';
import type {
  LiveModelInput,
  PatchTransaction,
} from '@evidence/protocol/agent';
import type { Request } from '@evidence/protocol';
import {
  compactCanonicalJson,
  assertValidDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import type { WorkspaceOwner } from './workspaceOwner.js';
import { acquireWorkspaceLease, workspaceIdentities } from './lease.js';
import {
  createLivePersistence,
  type PersistedModel,
  type PersistenceStatus,
} from './livePersistence.js';
import { workspaceFingerprint, readWorkspaceSnapshot } from './workspaces.js';
import { createMcpOperations, type McpOperations } from './mcpOperations.js';

export type EditRequest = Extract<
  Request,
  {
    method:
      | 'story.syncReads'
      | 'model.apply'
      | 'model.undo'
      | 'model.redo'
      | 'checkpoint.create'
      | 'checkpoint.restore'
      | 'assumption.resolve';
  }
>;
export type EditReceipt = {
  sessionId: string;
  operationId: string;
  revision: number;
  checkpointId?: string;
  data?: { createdIds: readonly string[] };
};
export type EditorState = {
  sessionId: string;
  revision: number;
  persistedRevision: number;
  sourceDigest: string;
  readOnly: boolean;
};
interface ImplementationSnapshot {
  document: DomainModelDocument;
  sourcePaths: ReadonlyMap<string, string>;
}
export interface WorkspaceEditor {
  readonly root: string;
  readonly mcpOperations: McpOperations;
  state(): EditorState;
  status(): PersistenceStatus;
  checkSource(): Promise<boolean>;
  implementationSnapshot(
    document: DomainModelDocument,
    revision?: number,
  ): ImplementationSnapshot;
  snapshot(): EditorState & {
    document: DomainModelDocument;
    canUndo: boolean;
    canRedo: boolean;
    checkpoints: readonly TurnCheckpoint[];
    currentCheckpointId?: string;
  };
  hasOperation(id: string): boolean;
  commitTurn(transactions: readonly PatchTransaction[]): EditReceipt;
  edit(request: EditRequest): EditReceipt;
  flush(retry?: boolean): Promise<EditorState>;
  verifySaved(): Promise<void>;
  close(discard?: boolean, teardown?: () => Promise<void>): Promise<void>;
}
export class EditorError extends Error {
  readonly code: string;
  readonly currentRevision: number;
  constructor(code: string, revision: number) {
    super(code);
    this.code = code;
    this.currentRevision = revision;
  }
}
interface Options {
  owner?: WorkspaceOwner;
  readOnly?: boolean;
  expectedDigest?: string;
  applied?: (state: EditorState, feedback?: LiveModelInput['feedback']) => void;
  persisted?: (model: PersistedModel) => void;
  status?: (status: PersistenceStatus) => void;
}
export async function openEditor(
  root: string,
  options: Options = {},
): Promise<WorkspaceEditor> {
  const owner = options.readOnly ? undefined : options.owner;
  owner?.assertHeld(root);
  const lock =
    options.readOnly || owner ? undefined : acquireWorkspaceLease([root]);
  const writable = !!(lock || owner);
  try {
    const identity = lock && JSON.stringify(workspaceIdentities(root));
    const ownsSource = () => {
      try {
        owner?.assertHeld(root);
        return (
          !identity || identity === JSON.stringify(workspaceIdentities(root))
        );
      } catch {
        return false;
      }
    };
    const initial = await readWorkspaceSnapshot(root);
    if (
      !ownsSource() ||
      (options.expectedDigest !== undefined &&
        options.expectedDigest !== initial.sourceDigest)
    )
      throw new EditorError('SOURCE_CHANGED', 0);
    const workspace = openWorkspace(initial.root);
    const policy = () =>
      readWorkspaceDeliverableInputs(workspace).effectiveConfig.delivery
        .hypermedia;
    const model = createModelSession({
      document: initial.document,
      maintainReads: createReadStorySynthesizer((doc) =>
        synthesizeReadStories(doc, policy()),
      ),
    });
    const sessionId = randomUUID();
    const mcpOperations = createMcpOperations(initial.root, sessionId);
    let savedSourcePaths = initial.sourcePaths;
    const layouts = new WeakMap<
      DomainModelDocument,
      ReadonlyMap<string, string>
    >();
    let lastDocument = model.getDocument();
    let lastSnapshot: ImplementationSnapshot = {
      document: initial.document,
      sourcePaths: initial.sourcePaths,
    };
    layouts.set(lastDocument, initial.sourcePaths);
    // Undo and checkpoint restoration reuse the original authoring document.
    const layoutFor = (document: DomainModelDocument) => {
      const existing = layouts.get(document);
      if (existing) return existing;
      layouts.set(document, savedSourcePaths);
      return savedSourcePaths;
    };
    let revision = 0,
      persistedRevision = 0,
      sourceDigest = initial.sourceDigest,
      closing = false,
      closed = false;
    const fail = (code: string): never => {
      throw new EditorError(code, revision);
    };
    const state = () => ({
      sessionId,
      revision,
      persistedRevision,
      sourceDigest,
      readOnly: !writable,
    });
    const receipts = new Map<
      string,
      { digest: string; receipt: EditReceipt }
    >();
    const queue = createLivePersistence({
      id: sessionId,
      rootPath: initial.root,
      sourceDigest,
      async write(document, expectedDigest, sourcePaths) {
        try {
          if (!ownsSource())
            throw new ModelSourceChangedError('磁盘上的模型目录已变更。');
          const saved = await commitModelDirectory(workspace.model, document, {
            expectedDigest,
            sourcePaths,
          });
          if (document === model.getDocument()) {
            lastDocument = document;
            lastSnapshot = {
              document: saved.savedDocument,
              sourcePaths: saved.sourcePaths,
            };
          }
          return { success: true, ...saved };
        } catch (error) {
          return {
            success: false,
            error: String(error),
            ...(error instanceof ModelSourceChangedError
              ? { conflict: true as const }
              : {}),
          };
        }
      },
      publish: (status) => options.status?.(status),
      committed(saved) {
        persistedRevision = saved.revision;
        sourceDigest = saved.sourceDigest;
        savedSourcePaths = saved.sourcePaths ?? savedSourcePaths;
        mcpOperations.persisted(saved.revision, saved.sourceDigest);
        options.persisted?.(saved);
      },
    });
    const checkSource = async () => {
      if (closed) return true;
      const ok = await queue.matchesDisk(async () => {
        const digest = await workspaceFingerprint(initial.root).catch(
          () => null,
        );
        return ownsSource() ? digest : null;
      });
      if (!ok && !closed) queue.markExternalChange();
      return ok;
    };
    const flush = async (retry = false) => {
      if (closed) fail('SESSION_CLOSED');
      const result = await queue.flush(retry);
      if (!result.success || queue.status().kind === 'conflict')
        fail(
          queue.status().kind === 'conflict' ? 'SOURCE_CHANGED' : 'SAVE_FAILED',
        );
      return state();
    };
    const verifySaved = async () => {
      do {
        await flush();
        if (
          writable &&
          (!(await checkSource()) || queue.status().kind === 'conflict')
        )
          fail('SOURCE_CHANGED');
      } while (queue.hasPending());
    };
    const track = trackPatchFeedback();
    let feedback: LiveModelInput['feedback'];
    model.subscribe((event) => {
      if (event.type === 'document-changed') feedback = track(event);
    });
    const publishChange = () => {
      const document = model.getDocument();
      queue.enqueue({
        persistenceId: sessionId,
        revision,
        document,
        sourcePaths: layoutFor(document),
      });
      options.applied?.(state(), feedback);
      feedback = undefined;
    };
    return {
      mcpOperations,
      commitTurn(transactions) {
        if (!writable) fail('READ_ONLY');
        if (closing || closed) fail('SESSION_CLOSED');
        if (!transactions.length) throw new EditorError('EMPTY_TURN', revision);
        const {
          id: operationId,
          turnId,
          focusNodeId,
          baseRevision,
        } = transactions[0];
        const digest = createHash('sha256')
          .update(compactCanonicalJson(transactions))
          .digest('hex');
        const previous = receipts.get(operationId);
        if (previous) {
          if (previous.digest !== digest) fail('OPERATION_ID_REUSED');
          return structuredClone(previous.receipt);
        }
        if (receipts.size >= 10000) fail('SESSION_OPERATION_LIMIT');
        if (queue.status().kind === 'conflict') fail('SOURCE_CHANGED');
        if (
          baseRevision !== revision ||
          transactions.some(
            (tx, i) =>
              tx.turnId !== turnId ||
              tx.baseRevision !== revision + i ||
              tx.revision !== revision + i + 1 ||
              !tx.patches.length,
          )
        )
          fail('REVISION_CONFLICT');
        model.applyCommittedTurn(transactions, { turnId, focusNodeId });
        revision += transactions.length;
        mcpOperations.applied(transactions, revision, turnId);
        const receipt = {
          sessionId,
          operationId,
          revision,
          checkpointId: turnId,
        };
        receipts.set(operationId, { digest, receipt });
        publishChange();
        return structuredClone(receipt);
      },
      root: initial.root,
      status: queue.status,
      implementationSnapshot(document, queryRevision) {
        // MCP clones committed snapshots. Staged agent edits have their own revision.
        const authoring =
          queryRevision === revision ? model.getDocument() : document;
        if (authoring !== lastDocument) {
          lastSnapshot = resolveModelDirectorySnapshot(
            authoring,
            layoutFor(authoring),
          );
          lastDocument = authoring;
        }
        return lastSnapshot;
      },
      checkSource,
      state,
      flush,
      verifySaved,
      snapshot: () => ({
        ...state(),
        document: model.getDocument(),
        canUndo: model.canUndo(),
        canRedo: model.canRedo(),
        checkpoints: model.getCheckpoints(),
        currentCheckpointId: model
          .getCheckpoints()
          .findLast((cp) => cp.afterDocument === model.getDocument())?.turnId,
      }),
      hasOperation: (id) => receipts.has(id),
      edit(request) {
        const { operationId, expectedRevision } = request.params;
        if (closing || closed || request.params.sessionId !== sessionId)
          fail('SESSION_CLOSED');
        if (!writable) fail('READ_ONLY');
        const digest = createHash('sha256')
          .update(compactCanonicalJson([request.method, request.params]))
          .digest('hex');
        const previous = receipts.get(operationId);
        if (previous) {
          if (previous.digest !== digest) fail('OPERATION_ID_REUSED');
          return structuredClone(previous.receipt);
        }
        if (expectedRevision !== revision) fail('REVISION_CONFLICT');
        if (queue.status().kind === 'conflict') fail('SOURCE_CHANGED');
        if (receipts.size >= 10000) fail('SESSION_OPERATION_LIMIT');
        const before = model.getDocument();
        const receipt: EditReceipt = { sessionId, operationId, revision };
        switch (request.method) {
          case 'model.apply':
          case 'assumption.resolve': {
            const operator =
              request.method === 'model.apply'
                ? request.params.operator
                : 'resolve_assumptions';
            // executeOperator performs the registry lookup and validates the operator-specific input.
            const { transaction } = model.dispatch(
              {
                operator,
                input: request.params.input,
              } as OperatorCommand,
              {
                beforeCommit(next) {
                  if (
                    operator !== 'upsert_stories' ||
                    next.readStories === before.readStories
                  )
                    return;
                  const routes = buildDeliveryRoutes(next);
                  const conflicts = (doc: DomainModelDocument) =>
                    resolveEffectiveRoutes(doc, routes)
                      .diagnostics.filter(
                        (d) => d.code === 'API_READ_ROLE_CONFLICT',
                      )
                      .map((d) => d.targetRef);
                  const after = conflicts(next);
                  if (!after.length) return;
                  const existing = new Set(conflicts(before));
                  if (after.some((ref) => !existing.has(ref)))
                    fail('API_READ_ROLE_CONFLICT');
                },
              },
            );
            if (transaction)
              receipt.data = { createdIds: transaction.createdIds };
            break;
          }
          case 'story.syncReads': {
            const readStories = synthesizeReadStories(before, policy());
            assertValidDomainModel({ ...before, readStories });
            model.syncReads(readStories);
            break;
          }
          case 'model.undo':
            if (!model.undo()) fail('NOTHING_TO_UNDO');
            break;
          case 'model.redo':
            if (!model.redo()) fail('NOTHING_TO_REDO');
            break;
          case 'checkpoint.create':
            receipt.checkpointId = randomUUID();
            model.captureCheckpoint(receipt.checkpointId);
            break;
          case 'checkpoint.restore':
            if (
              !model.restoreCheckpoint(
                request.params.checkpointId,
                request.params.position,
              )
            )
              fail('CHECKPOINT_UNAVAILABLE');
            break;
        }
        const changed = model.getDocument() !== before;
        if (changed) receipt.revision = ++revision;
        receipts.set(operationId, { digest, receipt });
        if (changed) publishChange();
        return structuredClone(receipt);
      },
      async close(discard = false, teardown) {
        if (closed) return;
        if (closing) fail('SESSION_CLOSING');
        closing = true;
        try {
          if (discard) await queue.pause();
          else await verifySaved();
          if (teardown) {
            await teardown();
            // File watchers may have stopped before the last external edit.
            if (!discard) await verifySaved();
          }
          queue.dispose();
          closed = true;
          lock?.release();
        } finally {
          if (discard && !closed) queue.resume();
          closing = false;
        }
      },
    };
  } catch (error) {
    lock?.release();
    throw error;
  }
}

/** Attribute live feedback to the original committed AI turn. */
function trackPatchFeedback() {
  const agentTurns = new Set<string>();
  let recent: { turnId: string; paths: Set<string> } | undefined;
  return (
    event: Extract<ModelSessionEvent, { type: 'document-changed' }>,
  ): LiveModelInput['feedback'] => {
    const previous = recent;
    recent = undefined;
    if (event.action === 'reload') return;
    const { checkpoint } = event;
    const edits =
      'transaction' in event ? [event.transaction] : event.transactions;
    const turnId =
      checkpoint?.transactions[0]?.source === 'agent'
        ? checkpoint.turnId
        : undefined;
    if (event.action === 'undo' && turnId)
      return { kind: 'undo_ai_write', turnId };
    if (event.action !== 'commit') return;
    const restored = checkpoint?.restoredTurnId;
    if (restored && agentTurns.has(restored))
      return { kind: 'undo_ai_write', turnId: restored };
    const paths = edits.flatMap((tx) =>
      tx.patches.flatMap((p) => (p.op === 'replace' ? [p.path] : [])),
    );
    if (turnId) {
      agentTurns.add(turnId);
      recent = { turnId, paths: new Set(paths) };
    } else if (
      previous &&
      edits[0]?.source === 'ui' &&
      paths.some((path) => previous.paths.has(path))
    ) {
      return { kind: 'overwrite_ai_write', turnId: previous.turnId };
    }
    return undefined;
  };
}
