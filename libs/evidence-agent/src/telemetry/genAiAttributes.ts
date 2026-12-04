import {
  ATTR_GEN_AI_CONVERSATION_ID,
  ATTR_GEN_AI_INPUT_MESSAGES,
  ATTR_GEN_AI_OUTPUT_MESSAGES,
  ATTR_GEN_AI_OPERATION_NAME,
  ATTR_GEN_AI_REQUEST_MODEL,
  ATTR_GEN_AI_TOOL_CALL_ARGUMENTS,
  ATTR_GEN_AI_TOOL_CALL_ID,
  ATTR_GEN_AI_TOOL_CALL_RESULT,
  ATTR_GEN_AI_TOOL_NAME,
  ATTR_GEN_AI_USAGE_INPUT_TOKENS,
  ATTR_GEN_AI_USAGE_OUTPUT_TOKENS,
} from '@opentelemetry/semantic-conventions/incubating';

export const genAi = {
  session: ATTR_GEN_AI_CONVERSATION_ID,
  input: ATTR_GEN_AI_INPUT_MESSAGES,
  output: ATTR_GEN_AI_OUTPUT_MESSAGES,
  operation: ATTR_GEN_AI_OPERATION_NAME,
  model: ATTR_GEN_AI_REQUEST_MODEL,
  tool: ATTR_GEN_AI_TOOL_NAME,
  callId: ATTR_GEN_AI_TOOL_CALL_ID,
  arguments: ATTR_GEN_AI_TOOL_CALL_ARGUMENTS,
  result: ATTR_GEN_AI_TOOL_CALL_RESULT,
  inputTokens: ATTR_GEN_AI_USAGE_INPUT_TOKENS,
  outputTokens: ATTR_GEN_AI_USAGE_OUTPUT_TOKENS,
} as const;

export function blockCodes(output?: string): string[] {
  if (!output) return [];
  try {
    const issues: unknown = JSON.parse(output)?.issues;
    if (Array.isArray(issues))
      return [
        ...new Set<string>(
          issues.flatMap((issue) =>
            issue?.severity === 'block' &&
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
  return [];
}
