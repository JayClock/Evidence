import { AsyncLocalStorage } from 'node:async_hooks';
import { z } from 'zod';
import type { McpOperationEvidence, McpOperationLookup } from '../types.js';
import type { EvidenceTool } from './toolset.js';

export const MODEL_OPERATION_TOOL = 'get_model_operation';

export class McpWriteOutcomeUnknownError extends Error {
  constructor() {
    super('写入回执暂时不可用；请查询原操作，勿重新执行。');
  }
}

export const operationMetadataSchema = z
  .strictObject({
    operationId: z.uuid().optional(),
    control: z
      .union([
        z.strictObject({ reserve: z.string().regex(/^[a-z_]{1,64}$/) }),
        z.strictObject({ acknowledge: z.uuid() }),
      ])
      .optional(),
  })
  .optional();

export interface OperationMetadata {
  input: z.infer<typeof operationMetadataSchema>;
  signal: AbortSignal;
  evidence?: McpOperationEvidence;
}
export const operationMetadata = new AsyncLocalStorage<OperationMetadata>();

const lookupInput = z.strictObject({ operationId: z.uuid().optional() });

export function createOperationRecoveryTool(
  lookup: (id?: string) => Promise<McpOperationLookup>,
): EvidenceTool {
  return {
    name: MODEL_OPERATION_TOOL,
    title: '核对中断的模型写入',
    description:
      '只读取运行时的持久提交证据。可按 operationId 核对指定写入，省略时列出尚未确认收到回执的操作。未知不表示成功或失败，不要据此重放。',
    inputSchema: lookupInput,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    async run(input) {
      const value = await lookup(lookupInput.parse(input).operationId);
      return { text: JSON.stringify(value), value };
    },
  };
}
