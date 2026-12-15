import {
  ATTR_GEN_AI_CONVERSATION_ID,
  ATTR_GEN_AI_INPUT_MESSAGES,
  ATTR_GEN_AI_OUTPUT_MESSAGES,
  ATTR_GEN_AI_OPERATION_NAME,
  ATTR_GEN_AI_PROVIDER_NAME,
  ATTR_GEN_AI_REQUEST_MODEL,
  ATTR_GEN_AI_RESPONSE_FINISH_REASONS,
  ATTR_GEN_AI_RESPONSE_MODEL,
  ATTR_GEN_AI_TOOL_CALL_ARGUMENTS,
  ATTR_GEN_AI_TOOL_CALL_ID,
  ATTR_GEN_AI_TOOL_CALL_RESULT,
  ATTR_GEN_AI_TOOL_NAME,
  ATTR_GEN_AI_USAGE_INPUT_TOKENS,
  ATTR_GEN_AI_USAGE_OUTPUT_TOKENS,
  ATTR_GEN_AI_USAGE_CACHE_CREATION_INPUT_TOKENS,
  ATTR_GEN_AI_USAGE_CACHE_READ_INPUT_TOKENS,
} from '@opentelemetry/semantic-conventions/incubating';

export const genAi = {
  session: ATTR_GEN_AI_CONVERSATION_ID,
  input: ATTR_GEN_AI_INPUT_MESSAGES,
  output: ATTR_GEN_AI_OUTPUT_MESSAGES,
  operation: ATTR_GEN_AI_OPERATION_NAME,
  provider: ATTR_GEN_AI_PROVIDER_NAME,
  model: ATTR_GEN_AI_REQUEST_MODEL,
  responseModel: ATTR_GEN_AI_RESPONSE_MODEL,
  finishReasons: ATTR_GEN_AI_RESPONSE_FINISH_REASONS,
  tool: ATTR_GEN_AI_TOOL_NAME,
  callId: ATTR_GEN_AI_TOOL_CALL_ID,
  arguments: ATTR_GEN_AI_TOOL_CALL_ARGUMENTS,
  result: ATTR_GEN_AI_TOOL_CALL_RESULT,
  inputTokens: ATTR_GEN_AI_USAGE_INPUT_TOKENS,
  outputTokens: ATTR_GEN_AI_USAGE_OUTPUT_TOKENS,
  cacheReadTokens: ATTR_GEN_AI_USAGE_CACHE_READ_INPUT_TOKENS,
  cacheWriteTokens: ATTR_GEN_AI_USAGE_CACHE_CREATION_INPUT_TOKENS,
} as const;

export function sensorCheck(
  output: string | undefined,
  inline: boolean,
): string[] | undefined {
  if (!output) return undefined;
  try {
    const result = JSON.parse(output);
    const issues: unknown = inline
      ? result?.sensorBlockers?.issues
      : result?.issues;
    if (Array.isArray(issues))
      return [
        ...new Set<string>(
          issues.flatMap((issue) =>
            (inline || issue?.severity === 'block') &&
            typeof issue.code === 'string' &&
            /^[\w.-]{1,80}$/.test(issue.code)
              ? [issue.code]
              : [],
          ),
        ),
      ];
  } catch {
    /* A failed tool can return plain text. */
  }
  return undefined;
}
