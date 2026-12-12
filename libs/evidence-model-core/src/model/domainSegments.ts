/** The last dotted part of a business key, lower-cased and safe inside a path. */
export const rawSegmentOf = (entityKey: string): string => {
  const last = entityKey.split('.').at(-1) ?? entityKey;
  const folded = last
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  return folded === '' ? 'resource' : folded;
};

/** English business nouns keep their model spelling, with only the final word pluralized. */
export const pluralSegmentOf = (entityKey: string): string => {
  const segment = rawSegmentOf(entityKey);
  const irregular: Record<string, string> = {
    person: 'people',
    child: 'children',
    analysis: 'analyses',
    status: 'statuses',
  };
  const words = segment.split('-');
  const word = words.pop()!;
  words.push(
    irregular[word] ??
      (/[^aeiou]y$/.test(word)
        ? word.slice(0, -1) + 'ies'
        : /(?:s|x|z|ch|sh)$/.test(word)
          ? word + 'es'
          : word + 's'),
  );
  return words.join('-');
};

export const aggregateCollectionName = (key: string) =>
  pluralSegmentOf(key).replaceAll('-', '_');
