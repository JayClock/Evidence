import { previewDelivery } from '@evidence/runtime';
import {
  LiveDeliveryInputSchema,
  type LiveDeliveryInput,
  type LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import path from 'node:path';

/**
 * Turning a project's model into the documents a delivery hand-off consists of.
 *
 * Live previews show the authoring revision; saved MCP hand-offs read disk.
 * Automatic delivery writes a single validated contract.
 */

export function parseLiveDeliveryInput(input: unknown): LiveDeliveryInput {
  const parsed = LiveDeliveryInputSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.path[0];
    throw new Error(
      first === 'document' || first === 'baseDocument'
        ? '无效的模型快照。'
        : '无效的 API 预览请求。',
    );
  }
  if (!path.isAbsolute(parsed.data.rootPath))
    throw new Error('无效的 API 预览请求。');
  return parsed.data;
}

export const livePreviewOf = (
  request: LiveDeliveryInput,
): Promise<LiveDeliveryPreview> =>
  previewDelivery(parseLiveDeliveryInput(request));
