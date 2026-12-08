/** Word tokens shared by the CEL analyzer and authoring surfaces. */
export const CEL_SYNTAX_VOCABULARY = {
  macros: ['all', 'exists', 'exists_one', 'filter', 'map'],
  wordOperators: ['in', 'as'],
  atoms: ['true', 'false', 'null'],
} as const;
