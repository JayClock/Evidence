import type { Method, Params } from '@evidence/protocol';
import { compactCanonicalJson } from '@evidence/schema';
import { EditorError, type EditRequest } from '../editor.js';
import { workspaceFingerprint } from '../workspaces.js';
import { json, type WorkspaceSession } from './session.js';

type SessionMethod = Exclude<
  Method,
  'initialize' | 'shutdown' | 'workspace.open' | 'workspace.create'
>;
export type RpcRequest<M extends SessionMethod = SessionMethod> = {
  [K in M]: { method: K; params: Params<K> };
}[M];
type SessionHandler<M extends SessionMethod> = (
  call: WorkspaceCall,
  request: RpcRequest<M>,
) => object | Promise<object>;
export type SessionHandlers = { [M in SessionMethod]: SessionHandler<M> };

type MutationMethod = {
  [M in SessionMethod]: Params<M> extends {
    operationId: string;
    expectedRevision: number;
  }
    ? M
    : never;
}[SessionMethod];
type ReceiptMethod = Exclude<MutationMethod, EditRequest['method']>;
export type OperationReceipt = {
  sessionId: string;
  operationId: string;
  revision: number;
  data: unknown;
};
type OperationResult = {
  data: unknown;
  revision?: number;
  afterCommit?: () => void;
};

export class WorkspaceCall {
  readonly snapshot: ReturnType<WorkspaceSession['editor']['snapshot']>;

  constructor(
    readonly session: WorkspaceSession,
    readonly signal?: AbortSignal,
  ) {
    this.snapshot = session.editor.snapshot();
  }

  get editor() {
    return this.session.editor;
  }

  get root() {
    return this.editor.root;
  }

  view(data: unknown) {
    const { sessionId, revision, sourceDigest } = this.snapshot;
    return { sessionId, revision, sourceDigest, data: json(data) };
  }

  stories() {
    return this.session.readStories(this.snapshot.document);
  }

  assertRevision(expected: number) {
    if (expected !== this.snapshot.revision)
      throw new EditorError('REVISION_CONFLICT', this.snapshot.revision);
  }

  assertCurrentRevision() {
    const { revision } = this.editor.state();
    if (revision !== this.snapshot.revision)
      throw new EditorError('REVISION_CONFLICT', revision);
  }

  async requireSaved() {
    const state = await this.editor.flush();
    if ((await workspaceFingerprint(this.root)) !== state.sourceDigest)
      throw new EditorError('SOURCE_CHANGED', this.snapshot.revision);
    return state.sourceDigest;
  }

  async requireSavedAtRevision() {
    const digest = await this.requireSaved();
    this.assertCurrentRevision();
    return digest;
  }
}

export function editModel(call: WorkspaceCall, request: EditRequest) {
  if (call.session.operationReceipts.has(request.params.operationId))
    throw Error('OPERATION_ID_REUSED');
  return call.editor.edit(request);
}

export function operationHandler<M extends ReceiptMethod>(
  execute: (
    call: WorkspaceCall,
    request: RpcRequest<M>,
  ) => OperationResult | Promise<OperationResult>,
): SessionHandler<M> {
  return (call, request) => {
    const { sessionId, readOnly, revision } = call.snapshot;
    if (readOnly) throw Error('READ_ONLY');
    const { operationId, expectedRevision } = request.params;
    if (call.editor.hasOperation(operationId))
      throw Error('OPERATION_ID_REUSED');
    const receipts = call.session.operationReceipts;
    const key = compactCanonicalJson([request.method, request.params]);
    const prior = receipts.get(operationId);
    if (prior) {
      if (prior.key !== key) throw Error('OPERATION_ID_REUSED');
      return prior.receipt;
    }
    const agentOperation =
      request.method === 'agent.start' ||
      request.method === 'agent.reply' ||
      request.method === 'approval.resolve';
    // Agent receipts check capacity first. Approval revisions bind to the ticket.
    if (!agentOperation) call.assertRevision(expectedRevision);
    if (receipts.size >= 10000) throw Error('SESSION_OPERATION_LIMIT');
    if (agentOperation && request.method !== 'approval.resolve')
      call.assertRevision(expectedRevision);
    const commit = (result: OperationResult) => {
      const receipt = {
        sessionId,
        operationId,
        revision: result.revision ?? revision,
        data: result.data,
      };
      receipts.set(operationId, { key, receipt });
      result.afterCommit?.();
      return receipt;
    };
    const result = execute(call, request);
    return result instanceof Promise ? result.then(commit) : commit(result);
  };
}
