import { randomUUID } from 'node:crypto';
import { MCP_WRITE_APPROVAL_MS } from '@evidence/agent';
import { compactCanonicalJson, digestBytes } from '@evidence/schema';
import type { McpPatchInput } from '@evidence/mcp';
export interface Approval {
  approvalId: string;
  taskId: string;
  revision: number;
  operator: string;
  actionDigest: string;
}
// Each instance belongs to one workspace session. Only the continuation retains the patch.
export function createApprovals(
  publish: (approval: Approval) => void,
  timeout = MCP_WRITE_APPROVAL_MS,
) {
  const pending = new Map<
    string,
    { ticket: Approval; deadline: number; finish: (allow: boolean) => void }
  >();
  return {
    request({
      taskId,
      revision,
      patch,
      signal,
    }: {
      taskId: string;
      revision: number;
      patch: McpPatchInput;
      signal: AbortSignal;
    }) {
      if (signal.aborted || pending.size >= 32) return Promise.resolve(false);
      const approvalId = randomUUID();
      const ticket = {
        approvalId,
        taskId,
        revision,
        operator: patch.command.operator,
        actionDigest: digestBytes(compactCanonicalJson(patch.command)),
      };
      const { promise, resolve, reject } = Promise.withResolvers<boolean>();
      const expire = () => finish(false);
      const deadline = performance.now() + timeout;
      const timer = setTimeout(expire, timeout);
      function release() {
        if (!pending.delete(approvalId)) return false;
        clearTimeout(timer);
        signal.removeEventListener('abort', expire);
        return true;
      }
      function finish(allow: boolean) {
        if (release()) resolve(allow);
      }
      pending.set(approvalId, { ticket, deadline, finish });
      signal.addEventListener('abort', expire, { once: true });
      try {
        publish({ ...ticket });
      } catch (error) {
        if (release()) reject(error);
      }
      return promise;
    },
    resolve(
      approvalId: string,
      taskId: string,
      expectedRevision: number,
      allow: boolean,
    ) {
      const item = pending.get(approvalId);
      if (
        !item ||
        item.ticket.taskId !== taskId ||
        item.ticket.revision !== expectedRevision
      )
        throw Error('APPROVAL_EXPIRED');
      if (performance.now() >= item.deadline) {
        item.finish(false);
        throw Error('APPROVAL_EXPIRED');
      }
      item.finish(allow);
    },
    close() {
      for (const item of pending.values()) item.finish(false);
    },
  };
}
