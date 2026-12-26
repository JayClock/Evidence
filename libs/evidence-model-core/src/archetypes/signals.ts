const negation =
  /(?:不(?:再|用|做|走|要|需(?:要)?|必|允许|接受|涉及|提供|采用|支持|进行|通过)?|无需|无须|没有|取消了|免去|禁止|拒绝|跳过|省略|免|非|无|\b(?:no|without|not|skip|never|don't|doesn't)(?:\s+(?:need|require|use|a|an|any|the|to))*)\s*$/i;
// In “零售不需要退款” the negation applies to the following object.
const deniedAfter =
  /^\s*(?:不需要(?:了)?\s*(?=$|\p{P})|已取消|不适用|(?:is |are )?not (?:needed|required)\b)/iu;

/** Prefer the longest alias. Only English needs word boundaries. */
export function compileSignal<T extends { terms: readonly string[] }>(
  entry: T,
) {
  const alternatives = entry.terms
    .toSorted((a, b) => b.length - a.length)
    .map((term) => {
      const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return /^[a-z]/i.test(term) ? `\\b${literal}\\b` : literal;
    });
  const expression = new RegExp(alternatives.join('|'), 'gi');
  return {
    entry,
    match(text: string) {
      const positive = new Map<string, string>();
      let denied = false;
      for (const hit of text.matchAll(expression)) {
        const phrase = hit[0];
        const start = hit.index;
        const end = start + phrase.length;
        if (
          negation.test(text.slice(Math.max(0, start - 48), start)) ||
          deniedAfter.test(text.slice(end, end + 24))
        ) {
          denied = true;
        } else {
          const key = phrase.toLowerCase();
          if (!positive.has(key)) positive.set(key, phrase);
        }
      }
      return { evidence: [...positive.values()], denied };
    },
  };
}
