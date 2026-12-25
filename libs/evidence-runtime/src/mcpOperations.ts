import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { checkWorkspacePath, workspacePaths } from '@evidence/model-io';
import { digestCanonicalJson } from '@evidence/schema';
import type {
  McpOperationEvidence,
  McpOperationLookup,
  McpOperationQuery,
  McpPatchInput,
  McpPatchResult,
} from '@evidence/mcp';
import { MODEL_OPERATORS } from '@evidence/model-session';
import { z } from 'zod';
import { workspaceIdentities } from './lease.js';
import { createLocalConfig } from './localConfig.js';

const lifetime = 24 * 60 * 60_000;
const capacity = 1024;
const affectedIdLimit = 8;
const id = z.uuid();
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const entryBase = z.object({
  operationId: id,
  operator: z.string().max(64),
  expires: z.number().int(),
  fingerprint: digest.optional(),
  acknowledged: z.boolean().optional(),
});
const entrySchema = z.union([
  entryBase.extend({
    status: z.enum(['not-executed', 'cancelled', 'rejected', 'unknown']),
    reason: z
      .enum(['NO_CHANGE', 'TURN_ENDED', 'WRITE_REJECTED', 'CANCELLED'])
      .optional(),
  }),
  entryBase.extend({
    status: z.literal('committed'),
    revision: z.number().int().positive(),
    editorSessionId: id,
    checkpointId: z.string().min(1).max(128),
    sourceDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    affectedIds: z.array(z.string().max(128)).max(affectedIdLimit).optional(),
  }),
]);
type Entry = z.infer<typeof entrySchema>;
type Pending = {
  owner: string;
  staged?: true;
  applied?: { revision: number; checkpointId: string; affectedIds?: string[] };
};
type TrackedAction = {
  operationId?: string;
  request: McpPatchInput;
  trackOperation?: true;
};

export interface McpOperations {
  lookup(
    query: McpOperationQuery,
    writableOwner?: string,
    retryOfTurnId?: string,
  ): McpOperationLookup;
  execute(
    input: TrackedAction,
    owner: string,
    signal: AbortSignal | undefined,
    write: (operationId: string | undefined) => Promise<McpPatchResult>,
    retryOfTurnId?: string,
  ): Promise<McpPatchResult>;
  applied(
    transactions: readonly { id: string; affectedIds: readonly string[] }[],
    revision: number,
    checkpointId: string,
  ): void;
  persisted(revision: number, sourceDigest: string): void;
  finish(owner: string, cancelled: boolean): void;
}

const unknown = (
  operationId: string,
  reason: string,
): McpOperationEvidence => ({
  operationId,
  status: 'unknown',
  reason,
});

function blocked(
  operation: McpOperationEvidence,
  error: string,
): McpPatchResult {
  return {
    success: false,
    error,
    revision: 0,
    undoable: false,
    diagnostics: [],
    operation,
  };
}

/** Keep only workspace-local, short-lived evidence; never persist arguments,
 * authorization, model data, or assistant text. A save and its evidence are
 * ordered, not assumed atomic: a crash between them leaves an unknown outcome. */
export function createMcpOperations(
  root: string,
  editorSessionId: string,
): McpOperations {
  const scope = digestCanonicalJson(workspaceIdentities(root));
  const filePath = path.join(workspacePaths(root).cache, 'mcp-operations.json');
  const file = createLocalConfig(
    filePath,
    z.object({ scope: digest, entries: z.array(entrySchema).max(capacity) }),
    { scope, entries: [] },
  );
  let entries: Map<string, Entry> | undefined;
  const live = new Map<string, Pending>();
  function records() {
    if (!entries) {
      checkWorkspacePath(root, filePath, 'file');
      const saved = file.read();
      entries = new Map(
        saved.scope === scope
          ? saved.entries.map((entry) => [entry.operationId, entry])
          : [],
      );
    }
    return entries;
  }
  const usable = (entry: Entry) => entry.expires > Date.now();
  function save(next: readonly Entry[]) {
    const map = new Map<string, Entry>();
    for (const entry of records().values()) {
      if (usable(entry)) map.set(entry.operationId, entry);
      else live.delete(entry.operationId);
    }
    for (const entry of next) map.set(entry.operationId, entry);
    if (map.size > capacity) throw new Error('模型操作查证记录已满。');
    checkWorkspacePath(root, filePath, 'file');
    file.save({ scope, entries: [...map.values()] });
    entries = map;
  }
  function evidence(entry: Entry): McpOperationEvidence {
    const {
      expires: _expires,
      fingerprint: _fingerprint,
      acknowledged: _acknowledged,
      ...value
    } = entry;
    if (value.status !== 'unknown') return value;
    const pending = live.get(entry.operationId);
    return {
      ...value,
      reason: pending?.staged
        ? 'STAGED'
        : pending && !pending.applied
          ? 'IN_PROGRESS'
          : 'COMMIT_EVIDENCE_MISSING',
    };
  }
  function settle(
    operationId: string,
    status: 'not-executed' | 'cancelled' | 'rejected',
    reason: 'NO_CHANGE' | 'TURN_ENDED' | 'WRITE_REJECTED' | 'CANCELLED',
    fingerprint?: string,
  ) {
    const entry = records().get(operationId)!;
    if (
      entry.status !== 'unknown' &&
      !(entry.status === 'not-executed' && !entry.reason)
    )
      return evidence(entry);
    const next = {
      ...entry,
      status,
      reason,
      ...(fingerprint && { fingerprint }),
    };
    try {
      save([next]);
      live.delete(operationId);
      return evidence(next);
    } catch {
      return unknown(operationId, 'EVIDENCE_UNAVAILABLE');
    }
  }

  function reserve(operator: string, owner: string) {
    if (!Object.hasOwn(MODEL_OPERATORS, operator))
      throw new Error('不是模型写入工具。');
    const entry: Entry = {
      operationId: randomUUID(),
      operator,
      status: 'not-executed',
      expires: Date.now() + lifetime,
    };
    save([entry]);
    live.set(entry.operationId, { owner });
    return entry;
  }

  return {
    lookup({ operationId, control }, owner, retryOfTurnId) {
      if (control && !owner) throw new Error('当前会话不能登记或确认写入。');
      if (control && 'reserve' in control)
        return { operations: [evidence(reserve(control.reserve, owner!))] };
      try {
        if (control && 'acknowledge' in control) {
          const entry = records().get(control.acknowledge);
          if (
            entry &&
            usable(entry) &&
            entry.status !== 'unknown' &&
            !entry.acknowledged &&
            live.get(entry.operationId)?.owner !== owner
          ) {
            save([{ ...entry, acknowledged: true }]);
            live.delete(entry.operationId);
          }
          return { operations: [] };
        }
        if (operationId) {
          const entry = records().get(operationId);
          return {
            operations: [
              entry && usable(entry)
                ? evidence(entry)
                : unknown(operationId, 'NO_OPERATION_EVIDENCE'),
            ],
          };
        }
        return {
          operations: [...records().values()]
            .reverse()
            .filter(
              (entry) =>
                usable(entry) &&
                (!entry.acknowledged ||
                  (entry.status === 'committed' &&
                    entry.checkpointId === retryOfTurnId)),
            )
            .slice(0, 20)
            .map(evidence),
        };
      } catch {
        return operationId
          ? { operations: [unknown(operationId, 'EVIDENCE_UNAVAILABLE')] }
          : { operations: [], unavailable: true };
      }
    },
    async execute(
      { operationId, request, trackOperation },
      owner,
      signal,
      write,
      retryOfTurnId,
    ) {
      if (!operationId) {
        if (!trackOperation) return write(undefined);
        operationId = reserve(request.command.operator, owner).operationId;
      }
      const pending = live.get(operationId);
      let entry: Entry | undefined;
      try {
        entry = records().get(operationId);
      } catch {
        return blocked(
          unknown(operationId, 'EVIDENCE_UNAVAILABLE'),
          '无法核对写入，未重新执行。',
        );
      }
      if (!entry || !usable(entry))
        return blocked(
          unknown(operationId, 'NO_OPERATION_EVIDENCE'),
          '找不到有效的操作证据，未执行写入。',
        );
      const fingerprint = digestCanonicalJson(request.command);
      if (
        entry.operator !== request.command.operator ||
        (entry.fingerprint && entry.fingerprint !== fingerprint)
      )
        return blocked(
          { operationId, status: 'rejected', reason: 'OPERATION_ID_REUSED' },
          '同一操作标识不能用于不同的请求。',
        );
      if (entry.fingerprint || entry.status !== 'not-executed')
        return blocked(evidence(entry), '此操作已处理或待核对，未再次执行。');
      if (pending?.owner !== owner)
        return blocked(
          evidence(entry),
          '原写入会话已结束；查证不会恢复写入授权。',
        );
      if (signal?.aborted)
        return blocked(
          settle(operationId, 'cancelled', 'CANCELLED', fingerprint),
          '已取消写入，未提交模型变更。',
        );
      for (const prior of records().values()) {
        if (prior === entry || !usable(prior)) continue;
        const previous = live.get(prior.operationId);
        if (
          prior.operator === entry.operator &&
          prior.status === 'unknown' &&
          (previous?.owner !== owner || previous.applied)
        )
          return blocked(
            evidence(prior),
            '有中断操作暂时无法确认，已阻止新的写入；请先核对原操作。',
          );
        if (
          prior.fingerprint === fingerprint &&
          (prior.status === 'unknown' ||
            (prior.status === 'committed' && !prior.acknowledged))
        )
          return blocked(
            evidence(prior),
            '此请求与待核对的操作相同，未再次执行。',
          );
        if (
          prior.operator === entry.operator &&
          prior.status === 'committed' &&
          prior.checkpointId === retryOfTurnId
        )
          return blocked(
            evidence(prior),
            '原轮次已提交此算子，重试不重新写入；如需新修改，请发起新一轮。',
          );
      }
      try {
        save([{ ...entry, status: 'unknown', fingerprint }]);
      } catch {
        return blocked(
          unknown(operationId, 'EVIDENCE_UNAVAILABLE'),
          '无法登记写入，未执行模型变更。',
        );
      }
      let result: McpPatchResult;
      try {
        result = await write(operationId);
      } catch {
        if (!pending.applied && signal?.aborted)
          return blocked(
            settle(operationId, 'cancelled', 'CANCELLED'),
            '已取消写入，未提交模型变更。',
          );
        return blocked(
          evidence(records().get(operationId)!),
          '写入结果暂时无法确认；请查证原操作，勿重放。',
        );
      }
      if (!result.success)
        return {
          ...result,
          operation: signal?.aborted
            ? settle(operationId, 'cancelled', 'CANCELLED')
            : settle(operationId, 'rejected', 'WRITE_REJECTED'),
        };
      if (!result.undoable)
        return {
          ...result,
          operation: settle(operationId, 'not-executed', 'NO_CHANGE'),
        };
      const current = records().get(operationId)!;
      if (current.status === 'committed')
        return { ...result, operation: evidence(current) };
      if (!pending.applied) {
        pending.staged = true;
        return { ...result, operation: evidence(current) };
      }
      return blocked(
        evidence(current),
        '写入结果暂时无法确认；请查证原操作，勿重放。',
      );
    },
    applied(transactions, revision, checkpointId) {
      for (const { id, affectedIds } of transactions) {
        const pending = live.get(id);
        if (pending) {
          const targets = affectedIds
            .slice(0, affectedIdLimit)
            .filter((id) => id.length <= 128);
          pending.staged = undefined;
          pending.applied = {
            revision,
            checkpointId,
            ...(targets.length && { affectedIds: targets }),
          };
        }
      }
    },
    persisted(revision, sourceDigest) {
      const updates: Entry[] = [];
      for (const [operationId, { applied }] of live) {
        if (applied?.revision !== revision) continue;
        const entry = records().get(operationId)!;
        if (!usable(entry)) {
          live.delete(operationId);
          continue;
        }
        updates.push({
          ...entry,
          status: 'committed',
          editorSessionId,
          revision,
          checkpointId: applied.checkpointId,
          sourceDigest,
          affectedIds: applied.affectedIds,
        });
      }
      if (!updates.length) return;
      try {
        save(updates);
        for (const entry of updates) live.delete(entry.operationId);
      } catch {
        // The model was saved, but no durable receipt can be reported.
      }
    },
    finish(owner, cancelled) {
      for (const [operationId, pending] of live) {
        if (pending.owner !== owner || pending.applied) continue;
        settle(
          operationId,
          cancelled ? 'cancelled' : 'not-executed',
          cancelled ? 'CANCELLED' : 'TURN_ENDED',
        );
        live.delete(operationId);
      }
    },
  };
}
