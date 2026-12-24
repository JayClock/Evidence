import { isRecord } from '@evidence/schema';
import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export const operationTool = 'get_model_operation';
const metadataKey = 'evidence/modelOperation';
const lookupTimeout = 5_000;
const statuses = {
  committed: true,
  'not-executed': true,
  cancelled: true,
  rejected: true,
  unknown: true,
};

interface Operation {
  operationId: string;
  status: string;
  operator?: string;
  reason?: string;
  revision?: number;
  editorSessionId?: string;
  checkpointId?: string;
  sourceDigest?: string;
}

function operationOf(value: unknown): value is Operation {
  return (
    !!value &&
    typeof value === 'object' &&
    'operationId' in value &&
    typeof value.operationId === 'string' &&
    'status' in value &&
    typeof value.status === 'string' &&
    Object.hasOwn(statuses, value.status)
  );
}

const recoveryMessage =
  '请先用 get_model_operation 核对原操作，勿自动重放。未知不代表成功或失败。';

export class McpOperationRecovery {
  readonly #client: Client;
  #operations = new Map<string, string>();
  #delivered = new Set<string>();
  constructor(client: Client) {
    this.#client = client;
  }

  async #lookup(
    signal?: AbortSignal,
    operationId?: string,
    control?: { reserve: string } | { acknowledge: string },
  ) {
    const result = await this.#client.callTool(
      {
        name: operationTool,
        arguments: operationId ? { operationId } : {},
        ...(control && { _meta: { [metadataKey]: { control } } }),
      },
      undefined,
      { signal, timeout: lookupTimeout },
    );
    signal?.throwIfAborted();
    const { isError, structuredContent } = result;
    if (
      isError ||
      !isRecord(structuredContent) ||
      !Array.isArray(structuredContent.operations) ||
      structuredContent.unavailable
    )
      throw new Error('无法读取运行时写入证据。');
    return structuredContent.operations.filter(
      (item): item is Operation =>
        operationOf(item) && (!operationId || item.operationId === operationId),
    );
  }

  async pending(signal?: AbortSignal) {
    this.#operations = new Map();
    this.#delivered = new Set();
    try {
      const operations = await this.#lookup(signal);
      return operations.length ? { operations } : undefined;
    } catch {
      signal?.throwIfAborted();
      return { operations: [], unavailable: true as const };
    }
  }

  async acknowledge(signal?: AbortSignal) {
    if (!this.#delivered.size || signal?.aborted) return;
    const delivered = this.#delivered;
    this.#delivered = new Set();
    for (const id of delivered) {
      if (signal?.aborted) break;
      await this.#lookup(signal, undefined, { acknowledge: id }).catch(
        () => undefined,
      );
    }
  }

  async write(
    name: string,
    callId: string,
    args: Record<string, unknown>,
    timeout: number,
    signal?: AbortSignal,
  ): Promise<CallToolResult> {
    const key = `${name}\0${callId}`;
    const operations = this.#operations;
    const delivered = this.#delivered;
    let operationId = operations.get(key);
    if (!operationId) {
      try {
        const [reserved] = await this.#lookup(signal, undefined, {
          reserve: name,
        });
        if (!reserved || reserved.status !== 'not-executed')
          throw new Error('操作登记未确认。');
        operationId = reserved.operationId;
      } catch {
        signal?.throwIfAborted();
        return {
          isError: true,
          content: [
            { type: 'text', text: '未能登记模型写入；未发送写入请求。' },
          ],
        };
      }
      if (operations.size >= 1024)
        operations.delete(operations.keys().next().value!);
      operations.set(key, operationId);
    }
    try {
      const result = await this.#client.callTool(
        {
          name,
          arguments: args,
          _meta: { [metadataKey]: { operationId } },
        },
        undefined,
        { signal, timeout },
      );
      signal?.throwIfAborted();
      if (!Array.isArray(result.content))
        throw new Error('MCP returned no tool content.');
      const operation = isRecord(result.structuredContent)
        ? result.structuredContent.operation
        : undefined;
      if (operationOf(operation) && operation.reason === 'RECEIPT_UNAVAILABLE')
        throw new Error('运行时未能返回写入回执。');
      if (
        operationOf(operation) &&
        operation.operationId === operationId &&
        operation.status !== 'unknown'
      ) {
        delivered.add(operationId);
      }
      signal?.throwIfAborted();
      return result as CallToolResult;
    } catch {
      signal?.throwIfAborted();
      let operation: Operation | undefined;
      try {
        [operation] = await this.#lookup(signal, operationId);
      } catch {
        signal?.throwIfAborted();
      }
      operation ??= {
        operationId,
        status: 'unknown',
        reason: 'EVIDENCE_UNAVAILABLE',
      };
      if (operation.status !== 'unknown') delivered.add(operationId);
      return {
        isError: operation.status !== 'committed',
        structuredContent: { operation },
        content: [
          {
            type: 'text',
            text: `原工具回执未返回，以下是运行时查证结果：${JSON.stringify(operation)}。${recoveryMessage}`,
          },
        ],
      };
    }
  }
}
