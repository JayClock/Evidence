import { expect, it } from 'vitest';
import {
  conversationSamples,
  evaluateQuestions,
  questionPrompt,
} from './conversationQuestions.js';

it('pairs each receipt with a closed case and withholds grading labels', () => {
  expect(conversationSamples).toHaveLength(16);
  for (const code of ['Q02', 'Q03', 'Q04', 'Q07', 'Q10', 'Q11', 'Q12', 'Q13']) {
    const pair = conversationSamples.filter((s) => s.id.startsWith(code));
    expect(pair.map((s) => s.silent)).toEqual([false, true]);
    for (const sample of pair) {
      expect(questionPrompt(sample, 'rules')).not.toMatch(
        /silent|topics|forbidden|Q\d+/u,
      );
      expect(evaluateQuestions(sample, '{}', () => [])).toBe(
        sample.silent ? 'silent' : 'missing',
      );
    }
  }
});

it('keeps malformed, suppressed, irrelevant and unreviewed questions distinct', () => {
  const [open, closed] = conversationSamples;
  if (!open || !closed) throw Error('Missing order');
  const source = { topic: 'source', question: '单价来自哪里？' };
  const raw = JSON.stringify({ followUps: [source] });
  expect(evaluateQuestions(open, '{', () => [])).toBe('invalid-json');
  expect(evaluateQuestions(closed, '{"approval":true}', () => [])).toBe(
    'invalid-envelope',
  );
  expect(evaluateQuestions(open, '{"followUps":false}', () => [])).toBe(
    'invalid-items',
  );
  expect(evaluateQuestions(open, raw, () => [])).toBe('rejected-or-duplicate');
  expect(
    evaluateQuestions(open, raw, () => [{ ...source, topic: 'contract' }]),
  ).toBe('off-topic');
  expect(
    evaluateQuestions(open, raw, () => [
      { ...source, question: open.forbidden },
    ]),
  ).toBe('forbidden-claim');
  expect(evaluateQuestions(closed, raw, () => [source])).toBe('unexpected');
  expect(evaluateQuestions(open, raw, () => [source])).toBe('needs-review');
});
