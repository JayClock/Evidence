import {
  LiveDeliveryInputSchema,
  type LiveDeliveryInput,
} from '@evidence/protocol/agent';
import path from 'node:path';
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
