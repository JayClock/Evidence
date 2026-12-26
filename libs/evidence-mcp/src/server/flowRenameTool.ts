import {
  previewFlowRename,
  ModelMutationError,
  FlowRenameCommitSchema,
} from '@evidence/model-session/contracts';
import { DomainModelValidationError } from '@evidence/model-core';
import type { z } from 'zod';
import type { ModelToolPorts, ModelToolResult } from './modelTools.js';
import { caughtToolFailure } from './toolRecovery.js';

const parameters = FlowRenameCommitSchema.pick({ rename: true });
export const previewFlowRenameToolName = 'preview_flow_rename';

export function flowRenamePreviewTool(
  ports: Pick<ModelToolPorts, 'loadDocument'>,
) {
  return {
    name: previewFlowRenameToolName,
    label: '预览故事或旅程重命名',
    description:
      '只读：按明确类型和 ID 查看重命名的影响，返回精确字段路径和预览修订。mode=title 只改显示标题；mode=id 迁移模型内引用，不更新外部消费者。核对影响并获用户确认后，向 rename_flow 提交原样的 rename 和 previewRevision。',
    parameters,
    readOnly: true,
    run: async ({
      rename,
    }: z.infer<typeof parameters>): Promise<ModelToolResult> => {
      try {
        const value = previewFlowRename(await ports.loadDocument(), rename);
        return { value, text: JSON.stringify(value, null, 2) };
      } catch (error) {
        if (
          !(error instanceof ModelMutationError) &&
          !(error instanceof DomainModelValidationError)
        )
          throw error;
        const failure = caughtToolFailure(previewFlowRenameToolName, error);
        return {
          text: failure.message,
          value: { error: failure.message, code: failure.code },
          failure,
          isError: true,
        };
      }
    },
  } as const;
}
