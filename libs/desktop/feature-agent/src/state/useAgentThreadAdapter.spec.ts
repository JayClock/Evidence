import { expect, it } from 'vitest';
import { convertMessage } from './useAgentThreadAdapter';
it('Q09 hides split, duplicate and unfinished trailers in the same visible message used for copy', () => {
  const fence = '```evidence-story\n{"followUps":[{}]}\n```';
  for (let offset = 1; offset <= fence.length; offset++) {
    const partial = fence.slice(0, offset);
    expect(
      convertMessage({ role: 'assistant', content: '正文\n' + partial }, true)
        .content,
    ).toBe('正文');
    const message = convertMessage(
      {
        role: 'assistant',
        content: [
          { type: 'text', text: '正文\n' + partial },
          { type: 'text', text: fence.slice(offset) + fence },
        ],
      },
      true,
    );
    expect(message.content).toEqual([
      { type: 'text', text: '正文\n' },
      { type: 'text', text: '' },
    ]);
  }
  expect(convertMessage({ role: 'user', content: fence }, true).content).toBe(
    fence,
  );
  expect(
    convertMessage(
      { role: 'assistant', content: '正文\n```story-suggestions\n[]\n```' },
      false,
    ).content,
  ).toBe('正文');
});
