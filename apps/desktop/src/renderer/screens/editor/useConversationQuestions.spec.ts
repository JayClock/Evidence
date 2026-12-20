import { expect, it } from 'vitest';
import {
  availableQuestions,
  startingQuestions,
} from './useConversationQuestions';
const none = {
  fields: false,
  rules: false,
  next: false,
  contract: false,
  engineering: false,
};
it('Q01 offers only available entry questions, preferring a real contract in engineering', () => {
  expect(startingQuestions(none)).toEqual(['这一步由谁办理，目的是什么？']);
  expect(
    startingQuestions({
      ...none,
      engineering: true,
      contract: true,
      fields: true,
      next: true,
      rules: true,
    }),
  ).toEqual([
    '接口如何传递这张凭证？',
    '这一步有哪些业务规则？',
    '这些字段来自哪里？',
  ]);
});
it('Q03 removes answered and unsupported questions without padding the group', () => {
  expect(
    availableQuestions(
      [
        { topic: 'contract', question: '请求参数呢？' },
        { topic: 'source', question: ' ＩＤ 来自哪里？' },
        { topic: 'next', question: '谁接手？' },
      ],
      ['id来自哪里!'],
      none,
    ),
  ).toEqual([]);
});
