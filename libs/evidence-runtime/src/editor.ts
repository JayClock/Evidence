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
} from '@evidence/model-io';
import {
  createModelSession,
  type OperatorCommand,
  type TurnCheckpoint,
} from '@evidence/model-session';
import type { PatchTransaction } from '@evidence/protocol/agent';
import type { Request } from '@evidence/protocol';
import {
  compactCanonicalJson,
  assertValidDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import { acquireWorkspaceLease } from './lease.js';
import {
  createLivePersistence,
  type PersistedModel,
  type PersistenceStatus,
} from './livePersistence.js';
import { readWorkspaceSnapshot } from './workspaces.js';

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
export interface WorkspaceEditor {
  readonly root: string;
  state(): EditorState;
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
  flush(): Promise<EditorState>;
  close(discard?: boolean): Promise<void>;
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
  readOnly?: boolean;
  expectedDigest?: string;
  applied?: (state: EditorState) => void;
  persisted?: (model: PersistedModel) => void;
  status?: (status: PersistenceStatus) => void;
}
export async function openEditor(
  root: string,
  options: Options = {},
): Promise<WorkspaceEditor> {
  const lock = options.readOnly ? undefined : acquireWorkspaceLease([root]);
  try {
    const initial = await readWorkspaceSnapshot(root);
    if (
      options.expectedDigest !== undefined &&
      options.expectedDigest !== initial.sourceDigest
    )
      throw new EditorError('SOURCE_CHANGED', 0);
    const workspace = openWorkspace(initial.root);
    const { hypermedia } =
      readWorkspaceDeliverableInputs(workspace).effectiveConfig.delivery;
    const model = createModelSession({
      document: initial.document,
      maintainReads: createReadStorySynthesizer((doc) =>
        synthesizeReadStories(doc, hypermedia),
      ),
    });
    const sessionId = randomUUID();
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
      readOnly: !lock,
    });
    const receipts = new Map<
      string,
      { digest: string; receipt: EditReceipt }
    >();
    const queue = createLivePersistence({
      id: sessionId,
      rootPath: initial.root,
      sourceDigest,
      async write(document, expectedDigest) {
        try {
          return {
            success: true,
            ...(await commitModelDirectory(workspace.model, document, {
              expectedDigest,
            })),
          };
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
        options.persisted?.(saved);
      },
    });
    const flush = async () => {
      if (closed) fail('SESSION_CLOSED');
      const result = await queue.flush();
      if (!result.success)
        fail(
          queue.status().kind === 'conflict' ? 'SOURCE_CHANGED' : 'SAVE_FAILED',
        );
      return state();
    };
    const publishChange = () => {
      queue.enqueue({
        persistenceId: sessionId,
        revision,
        document: model.getDocument(),
      });
      options.applied?.(state());
    };
    return {
      commitTurn(transactions) {
        if (!lock) fail('READ_ONLY');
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
      state,
      flush,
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
        if (!lock) fail('READ_ONLY');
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
            const { transaction } = model.dispatch({
              operator,
              input: request.params.input,
            } as OperatorCommand);
            if (transaction)
              receipt.data = { createdIds: transaction.createdIds };
            break;
          }
          case 'story.syncReads': {
            const readStories = synthesizeReadStories(before, hypermedia);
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
      async close(discard = false) {
        if (closed) return;
        if (closing) fail('SESSION_CLOSING');
        closing = true;
        try {
          if (!discard) await flush();
          await queue.pause();
          queue.dispose();
          closed = true;
          lock?.release();
        } finally {
          closing = false;
        }
      },
    };
  } catch (error) {
    lock?.release();
    throw error;
  }
}
