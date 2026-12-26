import { MAX_FRAME_BYTES, event, type Params } from '@evidence/protocol';
import type { AgentTurnFocus } from '@evidence/protocol/agent';
import type { DomainModelDocument } from '@evidence/schema';
import { AcceptanceInputError } from '../acceptanceInputs.js';
import { AgentTurnCancelledError } from '../agentRuntimeService.js';
import type { WorkspaceAutomation } from '../automation.js';
import type { WorkspaceEditor } from '../editor.js';
import { PreviewLane } from '../previewLane.js';
import { StoryReader } from '../storyService.js';
import { WriteScopeUnresolvedError } from '../turnWriteScope.js';
import type { RuntimeEvent } from '../rpc.js';
import type { WorkspaceAgent } from '../workspaceAgent.js';
import { bindWorkspaceMcp, type WorkspaceMcpBinding } from '../workspaceMcp.js';
import type { WorkspaceOwner } from '../workspaceOwner.js';
import { ChainSessions } from './chainSessions.js';
import type { OperationReceipt } from './request.js';

export type Notification = {
  jsonrpc: '2.0';
  method: 'event';
  params: RuntimeEvent;
};
type RetryableTurn = { focus?: AgentTurnFocus; prompt: string };
type Pending = { controller: AbortController; done: Promise<void> };

export const json = (value: unknown): unknown =>
  JSON.parse(JSON.stringify(value));

export class WorkspaceSession {
  readonly baseline: DomainModelDocument;
  readonly previews = new PreviewLane();
  readonly operationReceipts = new Map<
    string,
    { key: string; receipt: OperationReceipt }
  >();
  readonly chains: ChainSessions;
  private stories?: StoryReader;
  private mcpBinding?: WorkspaceMcpBinding;
  private readonly events: Notification[] = [];
  private readonly tasks = new Map<string, Pending>();
  // Only ordinary Agent tasks can be retried, within their original scope.
  private readonly seen = new Map<string, RetryableTurn | null>();
  private activeTurn?: string;
  private sequence = 0;
  private closed = false;
  agent?: WorkspaceAgent;
  automation?: WorkspaceAutomation;
  clients = 1;

  constructor(
    readonly editor: WorkspaceEditor,
    readonly identity: string,
    readonly owner: WorkspaceOwner | undefined,
    private readonly notify: (message: Notification) => void,
    resolveProfiles: ConstructorParameters<typeof ChainSessions>[0],
  ) {
    this.baseline = editor.snapshot().document;
    this.chains = new ChainSessions(resolveProfiles);
  }

  get turn() {
    return this.activeTurn;
  }

  get seq() {
    return this.sequence;
  }

  get isOpen() {
    return !this.closed;
  }

  readStories(document: DomainModelDocument) {
    return (this.stories ??= new StoryReader(document));
  }

  invalidate() {
    this.stories = undefined;
    this.previews.invalidate();
  }

  mcp() {
    return (this.mcpBinding ??= bindWorkspaceMcp(this.editor, {
      canWrite: () => !this.turn,
    }));
  }

  emit(
    revision: number,
    type: Notification['params']['type'],
    data: unknown = {},
    taskId?: string,
  ) {
    const { sessionId } = this.editor.state();
    const message = event.parse({
      jsonrpc: '2.0',
      method: 'event',
      params: {
        sessionId,
        revision,
        seq: this.sequence + 1,
        type,
        data: json(data),
        ...(taskId !== undefined && { taskId }),
      },
    });
    if (Buffer.byteLength(JSON.stringify(message)) > MAX_FRAME_BYTES) {
      message.params.type = 'failed';
      message.params.data = { code: 'FRAME_TOO_LARGE' };
    }
    this.sequence++;
    this.events.push(message);
    if (this.events.length > 128) this.events.shift();
    const { notify } = this;
    notify(message);
  }

  resume(after: number) {
    const snapshotRequired =
      after > this.seq || after < this.seq - this.events.length;
    return {
      seq: this.seq,
      snapshotRequired,
      events: snapshotRequired
        ? []
        : this.events.filter((e) => e.params.seq > after),
    };
  }

  originalTurn(taskId: string) {
    return this.seen.get(taskId);
  }

  startTurn(
    taskId: string,
    signal: AbortSignal | undefined,
    execute: (signal: AbortSignal) => Promise<unknown>,
    retry: RetryableTurn | null,
  ) {
    this.startTask(taskId, signal, execute, retry);
    this.activeTurn = taskId;
  }

  startTask(
    taskId: string,
    requestSignal: AbortSignal | undefined,
    execute: (signal: AbortSignal) => Promise<unknown>,
    retry: RetryableTurn | null = null,
  ) {
    requestSignal?.throwIfAborted();
    if (this.seen.has(taskId)) throw Error('TASK_ID_REUSED');
    if (this.tasks.size >= 8 || this.seen.size >= 10000)
      throw Error('TASK_LIMIT');
    const { sessionId, revision } = this.editor.state();
    this.seen.set(taskId, retry);
    const controller = new AbortController();
    const signal = requestSignal
      ? AbortSignal.any([requestSignal, controller.signal])
      : controller.signal;
    const finish = (
      type: 'completed' | 'cancelled' | 'failed',
      data: unknown,
    ) => {
      this.tasks.delete(taskId);
      if (this.turn === taskId) this.activeTurn = undefined;
      this.emit(revision, type, data, taskId);
    };
    const done = Promise.resolve()
      .then(() => execute(signal))
      .then(
        // The Agent may already have committed its result and be flushing it.
        (data) =>
          signal.aborted && this.turn !== taskId
            ? finish('cancelled', {})
            : finish('completed', data),
        (error: unknown) =>
          finish(
            (
              this.turn === taskId
                ? error instanceof AgentTurnCancelledError
                : signal.aborted
            )
              ? 'cancelled'
              : 'failed',
            signal.aborted
              ? {}
              : error instanceof AcceptanceInputError
                ? { code: error.code }
                : error instanceof WriteScopeUnresolvedError
                  ? { code: error.code, message: error.message }
                  : {},
          ),
      );
    this.tasks.set(taskId, { controller, done });
    return { sessionId, taskId, accepted: true };
  }

  cancelTask(taskId: string, agentOnly = false) {
    const task = this.tasks.get(taskId);
    const accepted =
      !!task &&
      !task.controller.signal.aborted &&
      (this.turn === taskId ? !!this.agent?.canCancelTurn(taskId) : !agentOnly);
    if (accepted) task.controller.abort();
    return { sessionId: this.editor.state().sessionId, taskId, accepted };
  }

  resolveApproval({
    approvalId,
    taskId,
    expectedRevision,
    allow,
  }: Params<'approval.resolve'>) {
    if (
      !this.agent ||
      this.turn !== taskId ||
      this.tasks.get(taskId)?.controller.signal.aborted
    )
      throw Error('APPROVAL_EXPIRED');
    this.agent.resolve(approvalId, taskId, expectedRevision, allow);
  }

  async stopWork() {
    for (const task of this.tasks.values()) task.controller.abort();
    await this.chains.close();
    await Promise.allSettled([...this.tasks.values()].map((task) => task.done));
    await this.agent?.close();
    this.agent = undefined;
  }

  finishClose() {
    this.previews.invalidate('SESSION_CLOSED');
    this.stories = undefined;
    this.mcpBinding?.close();
    this.closed = true;
  }
}
