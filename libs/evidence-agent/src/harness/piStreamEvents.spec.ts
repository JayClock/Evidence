import { fauxAssistantMessage } from '@earendil-works/pi-ai';
import { expect, it } from 'vitest';
import type { AgentStreamEvent } from '../client/streamEvents.js';
import { createPiEventProjector } from './piStreamEvents.js';

it('projects immutable assistant snapshots without redacted thinking or non-text tool output', () => {
  const events: AgentStreamEvent[] = [];
  const projector = createPiEventProjector((event) => events.push(event));
  const message = fauxAssistantMessage([
    { type: 'thinking', thinking: 'private thinking', redacted: true },
    { type: 'text', text: 'Saved.' },
  ]);
  projector.update({ type: 'message_start', message });
  projector.update({
    type: 'message_update',
    message,
    assistantMessageEvent: {
      type: 'thinking_delta',
      partial: message,
      contentIndex: 0,
      delta: 'private thinking',
    },
  });
  for (const delta of ['Sav', 'ed.']) {
    projector.update({
      type: 'message_update',
      message,
      assistantMessageEvent: {
        type: 'text_delta',
        partial: message,
        contentIndex: 1,
        delta,
      },
    });
  }
  projector.update({
    type: 'tool_execution_start',
    toolName: 'save',
    toolCallId: 'save-1',
    args: { revision: 4 },
  });
  projector.update({
    type: 'tool_execution_end',
    toolName: 'save',
    toolCallId: 'save-1',
    isError: false,
    result: {
      isError: true,
      content: [
        { type: 'image', data: 'private image', mimeType: 'image/png' },
        { type: 'text', text: 'Permission denied' },
      ],
      details: { diagnostics: 'private diagnostics' },
    },
  });
  projector.finish();

  expect(events[0]).toEqual({
    type: 'assistant-message',
    done: false,
    parts: [{ type: 'text', text: 'Sav' }],
  });
  expect(events.at(-1)).toEqual({
    type: 'assistant-message',
    done: true,
    parts: [
      { type: 'text', text: 'Saved.' },
      {
        type: 'tool-call',
        toolName: 'save',
        toolCallId: 'save-1',
        input: { revision: 4 },
      },
    ],
  });
  expect(events).toContainEqual({
    type: 'tool-call-completed',
    toolName: 'save',
    toolCallId: 'save-1',
    output: 'Permission denied',
    isError: true,
  });
  expect(JSON.stringify(events)).not.toContain('private');
});
