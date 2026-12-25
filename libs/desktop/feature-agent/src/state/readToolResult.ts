import { isRecord } from '@evidence/schema';

/** ACP and Pi may carry JSON in MCP text blocks instead of structured output. */
export function readToolResult(result: unknown): unknown {
  if (isRecord(result)) {
    if (result.structuredContent !== undefined) return result.structuredContent;
    if (Array.isArray(result.content)) result = result.content;
  }
  if (Array.isArray(result) && result.length > 0) {
    const text = result.flatMap((part: unknown) => {
      if (typeof part === 'string') return [part];
      if (
        isRecord(part) &&
        part.type === 'text' &&
        typeof part.text === 'string'
      )
        return [part.text];
      return [];
    });
    if (text.length) result = text.join('\n');
  }
  if (typeof result !== 'string') return result;
  try {
    return JSON.parse(result);
  } catch {
    return result;
  }
}
