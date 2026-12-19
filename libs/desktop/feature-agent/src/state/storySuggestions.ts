const suggestionBlock =
  /(?:^|\n)\s*```story-suggestions[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```[ \t]*(?=\r?$)/mu;

export const stripStorySuggestions = (text: string): string =>
  suggestionBlock.test(text)
    ? text.replace(suggestionBlock, '').trimEnd()
    : text;
