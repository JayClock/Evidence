import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type {
  AgentPromptInput,
  AgentPromptResult,
  McpWriteSettlement,
  LiveModelInput,
  PatchCommittedPayload,
  PatchTransaction,
} from '@evidence-poc/desktop-contracts/agentIpc';
import type {
  ModelSession,
  ModelSessionEvent,
  ModelTransaction,
} from '@evidence-poc/evidence-model-session';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';

type LiveModelConnection = {
  getRevision: () => number;
  commitMcpPatch: (ticket: string) => Promise<McpWriteSettlement>;
  prompt: (
    input: AgentPromptInput,
    isCancelled?: () => boolean,
  ) => Promise<AgentPromptResult>;
};

/** Synchronize local edits before granting an external writer exclusive access. */
export const useLiveModelBridge = (
  rootPath: string,
  session: ModelSession,
  baseDocument: DomainModelDocument,
) => {
  const connection = useRef<LiveModelConnection | null>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useLayoutEffect(() => {
    const api = window.evidenceAPI.agent;
    const editorId = globalThis.crypto.randomUUID();
    let current = 0;
    let active = true;
    let running = false;
    let fault: string | null = null;
    let sendError: string | null = null;
    let publication: Promise<void>;
    const pending = new Map<number, PatchTransaction>();
    const feedbackFor = trackPatchFeedback(session);
    const publish = (feedback?: LiveModelInput['feedback']) => {
      if (fault) return;
      const sent = ++current;
      setRevision(sent);
      publication = api
        .notifyModelChanged({
          rootPath,
          editorId,
          revision: sent,
          document: session.getDocument(),
          baseDocument,
          ...(feedback && { feedback }),
        })
        .then(() => {
          if (active && sent === current) {
            sendError = null;
            setError(null);
          }
        })
        .catch((cause: unknown) => {
          if (active && sent === current) {
            sendError = cause instanceof Error ? cause.message : String(cause);
            setError(sendError);
          }
        });
    };
    const receive = ({
      rootPath: root,
      editorId: id,
      transaction: tx,
    }: PatchCommittedPayload) => {
      if (!active || root !== rootPath || id !== editorId || fault) return;
      if (tx.revision <= current) return; // Already replayed, or from an obsolete revision.
      pending.set(tx.revision, tx);
      for (
        let next = pending.get(current + 1);
        next;
        next = pending.get(current + 1)
      ) {
        try {
          if (next.baseRevision !== current)
            throw new Error('补丁基线与画布版本不一致。');
          session.applyCommittedTransaction(next, {
            turnId: next.turnId,
            focusNodeId: next.focusNodeId,
          });
        } catch (cause) {
          fault =
            cause instanceof Error
              ? cause.message
              : '无法重放已提交的模型补丁。';
          setError(fault);
          return;
        }
        current = next.revision;
        pending.delete(current);
        setRevision(current);
      }
    };
    const unsubscribe = session.subscribe((event) => {
      if (event.type !== 'document-changed') return;
      const feedback = feedbackFor(event);
      if (event.action !== 'stage') publish(feedback);
    });
    const unsubscribePatch = api.onPatchCommitted(receive);
    publish();
    const withWriteLock = async <T>(
      run: () => Promise<T>,
    ): Promise<T | { success: false; error: string }> => {
      if (session.getPendingReview())
        return { success: false, error: '请先完成当前修改复核。' };
      if (running || fault || session.isDocumentLocked())
        return {
          success: false,
          error: fault ?? '当前模型正在编辑或重新加载。',
        };
      running = true;
      const unlock = session.lockDocument();
      try {
        await publication;
        if (!active) return { success: false, error: '项目已切换。' };
        if (sendError) return { success: false, error: sendError };
        return await run();
      } finally {
        unlock();
        running = false;
      }
    };
    const replay = (transactions: readonly PatchTransaction[]) => {
      for (const transaction of transactions)
        receive({ rootPath, editorId, transaction });
      if (!fault && pending.size) {
        fault = '补丁事务序列不完整，请重新打开项目。';
        setError(fault);
      }
    };
    connection.current = {
      getRevision: () => current,
      commitMcpPatch: (ticket) =>
        withWriteLock(async (): Promise<McpWriteSettlement> => {
          const result = await api.commitMcpPatch({
            rootPath,
            editorId,
            revision: current,
            ticket,
          });
          replay(result.transaction ? [result.transaction] : []);
          return fault ? { success: false, error: fault } : result;
        }),
      prompt: (input, isCancelled) =>
        withWriteLock(async (): Promise<AgentPromptResult> => {
          if (isCancelled?.()) return { success: false, error: '访谈已取消。' };
          const result = await api.prompt({
            ...input,
            editorId,
            revision: current,
          });
          replay(result.transactions ?? []);
          return fault ? { success: false, error: fault } : result;
        }),
    };
    return () => {
      active = false;
      connection.current = null;
      unsubscribe();
      unsubscribePatch();
    };
  }, [rootPath, session, baseDocument]);
  const prompt = useCallback(
    async (
      input: AgentPromptInput,
      isCancelled?: () => boolean,
    ): Promise<AgentPromptResult> =>
      connection.current?.prompt(input, isCancelled) ?? {
        success: false,
        error: '当前画布尚未同步。',
      },
    [],
  );
  const getRevision = useCallback(
    () => connection.current?.getRevision() ?? 0,
    [],
  );
  const commitMcpPatch = useCallback(
    async (ticket: string): Promise<McpWriteSettlement> =>
      connection.current?.commitMcpPatch(ticket) ?? {
        success: false,
        error: '当前画布尚未同步。',
      },
    [],
  );
  return { revision, error, prompt, getRevision, commitMcpPatch };
};

/** Keep the history transaction identity through grouped undo and redo. */
function trackPatchFeedback(session: ModelSession) {
  const agentTurns = new WeakMap<ModelTransaction, string>();
  let staged: string | undefined;
  let accepted: { turnId: string; paths: Set<string> } | undefined;
  return (
    event: Extract<ModelSessionEvent, { type: 'document-changed' }>,
  ): LiveModelInput['feedback'] => {
    if (event.action === 'stage') {
      staged =
        event.transaction.source === 'agent'
          ? session.getPendingReview()?.turnId
          : undefined;
      if (staged) agentTurns.set(event.transaction, staged);
      return;
    }
    const previous = accepted;
    accepted = undefined;
    const reviewed = staged;
    staged = undefined;
    if (event.action === 'revert-review' && reviewed)
      return { kind: 'reject_patch', turnId: reviewed };
    if (!('transaction' in event || 'transactions' in event)) return;
    const edits =
      'transaction' in event ? [event.transaction] : event.transactions;
    const turnId = agentTurns.get(edits[0]);
    if (event.action === 'undo' && turnId)
      return { kind: 'undo_ai_write', turnId };
    if (event.action !== 'commit') return;
    // Only an immediate replacement of the exact field is an overwrite. Array
    // indices can point at different entities after an intervening edit.
    const paths = edits.flatMap((tx) =>
      tx.patches.flatMap((p) => (p.op === 'replace' ? [p.path] : [])),
    );
    if (turnId) accepted = { turnId, paths: new Set(paths) };
    else if (
      previous &&
      edits[0].source === 'ui' &&
      paths.some((path) => previous.paths.has(path))
    )
      return { kind: 'overwrite_ai_write', turnId: previous.turnId };
    return;
  };
}
