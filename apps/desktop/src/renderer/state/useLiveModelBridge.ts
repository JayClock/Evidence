import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type {
  AgentPromptInput,
  AgentPromptResult,
  McpWriteSettlement,
  LiveModelInput,
  PatchCommittedPayload,
  PatchTransaction,
} from '@evidence/desktop-contracts/agentIpc';
import type { ModelSession, ModelSessionEvent } from '@evidence/model-session';
import type { DomainModelDocument } from '@evidence/schema';
import { observeDraft } from './modelingPerformance';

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
    let atomicReview = false;
    let fault: string | null = null;
    let sendError: string | null = null;
    let publication: Promise<void>;
    const pending = new Map<number, PatchTransaction>();
    const feedbackFor = trackPatchFeedback();
    let replaying = false;
    let draft: ReturnType<typeof observeDraft>;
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
    const enqueue = (tx: PatchTransaction) => {
      if (tx.revision > current) pending.set(tx.revision, tx);
    };
    const failSequence = () => {
      fault = '补丁事务序列不完整，请重新打开项目。';
      setError(fault);
    };
    const drainReady = (atomic = false) => {
      if (!active || fault || !pending.size) return;
      const first = pending.get(current + 1);
      if (!first) return;
      const transactions: PatchTransaction[] = [];
      let revision = current;
      for (
        let next: PatchTransaction | undefined = first;
        next;
        next = pending.get(revision + 1)
      ) {
        if (
          next.baseRevision !== revision ||
          next.revision !== revision + 1 ||
          next.turnId !== first.turnId
        ) {
          failSequence();
          return;
        }
        transactions.push(next);
        revision = next.revision;
      }
      if (atomic && transactions.length !== pending.size) return;
      try {
        replaying = true;
        session.applyCommittedTurn(transactions, {
          turnId: first.turnId,
          focusNodeId: first.focusNodeId,
        });
        current = revision;
        for (const tx of transactions) pending.delete(tx.revision);
        setRevision(current);
        draft?.progress(first.turnId, session.getDocument().entities);
      } catch (cause) {
        fault =
          cause instanceof Error ? cause.message : '无法重放已提交的模型补丁。';
        setError(fault);
      } finally {
        replaying = false;
      }
    };
    const settleRemaining = () => {
      drainReady(atomicReview);
      if (active && !fault && pending.size) failSequence();
    };
    const receive = ({
      rootPath: root,
      editorId: id,
      transaction: tx,
    }: PatchCommittedPayload) => {
      if (!active || root !== rootPath || id !== editorId || fault) return;
      // Review writes are only authoritative in the settled prompt response.
      if (atomicReview) return;
      enqueue(tx);
      drainReady();
      if (!running) settleRemaining();
    };
    const unsubscribe = session.subscribe((event) => {
      if (event.type !== 'document-changed') return;
      const feedback = feedbackFor(event);
      if (!replaying) {
        draft?.close();
        publish(feedback);
      }
    });
    const unsubscribePatch = api.onPatchCommitted(receive);
    publish();
    const withWriteLock = async <T>(
      run: () => Promise<T>,
      atomic = false,
    ): Promise<T | { success: false; error: string }> => {
      if (running || fault || session.isDocumentLocked())
        return {
          success: false,
          error: fault ?? '当前模型正在编辑或重新加载。',
        };
      running = true;
      draft?.close();
      atomicReview = atomic;
      const unlock = session.lockDocument();
      let result: T;
      try {
        await publication;
        if (!active) return { success: false, error: '项目已切换。' };
        if (sendError) return { success: false, error: sendError };
        result = await run();
      } finally {
        settleRemaining();
        atomicReview = false;
        unlock();
        running = false;
      }
      return fault ? { success: false, error: fault } : result;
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
          if (result.transaction) enqueue(result.transaction);
          return result;
        }),
      prompt: async (input, isCancelled) => {
        const atomic =
          input.focus?.kind === 'canvas' && !!input.focus.reviewRequest;
        const started = performance.now();
        let observation: ReturnType<typeof observeDraft>;
        let response: AgentPromptResult | undefined;
        try {
          response = await withWriteLock(
            async (): Promise<AgentPromptResult> => {
              if (isCancelled?.())
                return { success: false, error: '访谈已取消。' };
              if (!session.getDocument().entities.length) {
                observation = observeDraft(input, started);
                draft = observation;
              }
              const result = await api.prompt({
                ...input,
                editorId,
                revision: current,
              });
              if (!atomic || result.success)
                result.transactions?.forEach(enqueue);
              return result;
            },
            atomic,
          );
          return response;
        } finally {
          observation?.settle(response);
        }
      },
    };
    return () => {
      active = false;
      draft?.close();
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
