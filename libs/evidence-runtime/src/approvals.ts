import { randomUUID } from 'node:crypto';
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
  timeout = 120000,
) {
  const pending = new Map<
    string,
    { ticket: Approval; finish: (allow: boolean) => void }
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
      return new Promise<boolean>((resolve, reject) => {
        const expire = () => finish(false);
        const timer = setTimeout(expire, timeout);
        function finish(allow: boolean) {
          if (!pending.delete(approvalId)) return;
          clearTimeout(timer);
          signal.removeEventListener('abort', expire);
          resolve(allow);
        }
        pending.set(approvalId, { ticket, finish });
        signal.addEventListener('abort', expire, { once: true });
        try {
          publish({ ...ticket });
        } catch (error) {
          reject(error);
          expire();
        }
      });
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
      item.finish(allow);
    },
    close() {
      for (const item of pending.values()) item.finish(false);
    },
  };
}
