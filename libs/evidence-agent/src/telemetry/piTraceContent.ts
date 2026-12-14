import type { Message } from '@earendil-works/pi-ai';
import { redactTraceText } from './redactTraceText.js';

export function traceJson(value: unknown): string | undefined {
  try {
    const text = JSON.stringify(value);
    return text === undefined ? undefined : redactTraceText(text);
  } catch {
    return undefined;
  }
}

export function traceMessage(message: Exclude<Message, { role: 'system' }>) {
  const role = message.role === 'toolResult' ? 'tool' : message.role;
  const parts =
    typeof message.content === 'string'
      ? [{ type: 'text', content: redactTraceText(message.content) }]
      : message.content
          .slice(0, 8)
          .flatMap((part): Record<string, unknown>[] => {
            switch (part.type) {
              case 'text':
                return [{ type: 'text', content: redactTraceText(part.text) }];
              case 'thinking':
                return part.redacted
                  ? []
                  : [
                      {
                        type: 'reasoning',
                        content: redactTraceText(part.thinking),
                      },
                    ];
              case 'toolCall':
                return [
                  {
                    type: 'tool_call',
                    id: part.id,
                    name: part.name,
                    arguments: traceJson(part.arguments),
                  },
                ];
              default:
                return [];
            }
          });
  if (message.role === 'toolResult') {
    return {
      role,
      parts: [
        {
          type: 'tool_call_response',
          id: message.toolCallId,
          response: message.isError
            ? undefined
            : parts.map((part) => part.content).join('\n'),
        },
      ],
    };
  }
  return { role, parts };
}
