import { describe, expect, it } from 'vitest';

import {
  isVocabularyId,
  vocabularyIds,
  vocabularyLabels,
} from './vocabulary.js';

const SAMPLE = {
  first: { label: '第一个' },
  second: { label: '第二个' },
} as const;

describe('vocabulary declaration', () => {
  it('keeps the declared order when listing ids', () => {
    expect(vocabularyIds(SAMPLE)).toEqual(['first', 'second']);
  });

  it('derives labels from the same declaration', () => {
    expect(vocabularyLabels(SAMPLE)).toEqual({
      first: '第一个',
      second: '第二个',
    });
  });

  it('guards the declared ids and nothing else', () => {
    expect(isVocabularyId(SAMPLE, 'first')).toBe(true);
    expect(isVocabularyId(SAMPLE, 'third')).toBe(false);
    expect(isVocabularyId(SAMPLE, 1)).toBe(false);
    expect(isVocabularyId(SAMPLE, undefined)).toBe(false);
  });

  it('accepts each key only when the declaration owns it', () => {
    for (const id of [
      ...vocabularyIds(SAMPLE),
      ...Object.getOwnPropertyNames(Object.prototype),
    ]) {
      expect(isVocabularyId(SAMPLE, id)).toBe(
        vocabularyIds(SAMPLE).some((declared) => declared === id),
      );
      expect(isVocabularyId({ [id]: { label: id } }, id)).toBe(true);
    }
  });
});
