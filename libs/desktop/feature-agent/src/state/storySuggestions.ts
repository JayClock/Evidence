const suggestionBlock =
  /(?:^|\n)\s*```story-suggestions[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t]*(?=\r?$)/mu;

export function readStorySuggestions(text: string): readonly string[] {
  const block = suggestionBlock.exec(text)?.[1];
  if (!block) return [];
  const suggestions = [
    ...new Set(
      block
        .split(/\r?\n/u)
        .map((line) => line.replace(/^\s*(?:[-*]\s|\d+[.、]\s*)?/u, '').trim())
        .filter((line) => line.length > 0 && line.length <= 120),
    ),
  ].slice(0, 3);
  return suggestions.length >= 2 ? suggestions : [];
}

export const stripStorySuggestions = (text: string): string =>
  suggestionBlock.test(text)
    ? text.replace(suggestionBlock, '').trimEnd()
    : text;
