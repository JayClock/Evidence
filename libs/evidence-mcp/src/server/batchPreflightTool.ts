import {
  operatorContracts,
  type OperatorCommand,
} from '@evidence/model-session/contracts';
import { z } from 'zod';
import type { EvidenceMcpAppClient } from '../types.js';
import { MCP_MODEL_OPERATOR_NAMES } from './modelTools.js';
import type { EvidenceTool } from './toolset.js';

export const PREFLIGHT_TOOL_NAME = 'preflight_model_operator';

const inputSchema = z.strictObject({
  operator: z.enum(MCP_MODEL_OPERATOR_NAMES),
  input: z
    .record(z.string(), z.unknown())
    .describe(
      '与所选正式工具完全相同的结构化参数。使用业务 key 引用同批对象。',
    ),
});

export function createBatchPreflightTool(
  client: EvidenceMcpAppClient,
): EvidenceTool {
  return {
    name: PREFLIGHT_TOOL_NAME,
    title: '预检批量模型变更',
    description:
      '可选：复杂或不确定的批量编辑提交前，在当前修订上只读验证相同算子参数。只返回首个阻断问题及可用的定位、候选或待确认动作。通过不等于保存、授权或业务验收；正式提交仍会重验。简单编辑可直接提交。',
    inputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    async run(raw) {
      const { operator, input } = inputSchema.parse(raw);
      const { inputSchema: operatorSchema, label } =
        operatorContracts[operator];
      const parsed = operatorSchema.safeParse(input);
      if (!parsed.success) {
        const issue = parsed.error.issues[0]!;
        const value = {
          status: 'rejected',
          authorized: false,
          error: issue.message,
          diagnostic: {
            code:
              issue.code === 'custom' &&
              typeof issue.params?.['validationCode'] === 'string'
                ? issue.params['validationCode']
                : issue.code,
            inputPath: issue.path,
          },
        };
        return { value, text: JSON.stringify(value), isError: true };
      }
      const { document } = await client.getDomainModel({ includeRules: true });
      const { value: checked } = await client.readModelDiagnostics({
        method: 'preflight_model_operator',
        request: {
          operator,
          rationale: label,
          baseline: document,
          command: { operator, input: parsed.data } as OperatorCommand,
        },
      });
      // This diagnostic method returns the host's decision, never a save receipt.
      if (
        !checked ||
        typeof checked !== 'object' ||
        !('success' in checked) ||
        typeof checked.success !== 'boolean' ||
        !('revision' in checked) ||
        typeof checked.revision !== 'number'
      )
        throw new Error('无法读取模型预检结果。');
      const value = checked.success
        ? { status: 'valid', revision: checked.revision, authorized: false }
        : {
            status:
              'code' in checked && checked.code === 'review.required'
                ? 'review_required'
                : 'rejected',
            revision: checked.revision,
            authorized: false,
            ...('error' in checked && { error: checked.error }),
            diagnostic: ('diagnostic' in checked && checked.diagnostic) || {
              code: 'PATCH_REJECTED',
            },
          };
      return {
        value,
        text: JSON.stringify(value),
        ...(!checked.success && { isError: true }),
      };
    },
  };
}
