import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
} from '@codemirror/language';
import type { StreamParser, StringStream } from '@codemirror/language';
import { tags } from '@lezer/highlight';

import { CEL_SYNTAX_VOCABULARY } from '@evidence-poc/evidence-cel';
import { VALUE_TYPE_NAMES } from '@evidence-poc/evidence-schema';

const macros = new Set<string>(CEL_SYNTAX_VOCABULARY.macros);
const wordOperators = new Set<string>(CEL_SYNTAX_VOCABULARY.wordOperators);
const atoms = new Set<string>(CEL_SYNTAX_VOCABULARY.atoms);
const types = new Set<string>(VALUE_TYPE_NAMES);

export interface CelParserState {
  /** Quote character while inside a string literal, null otherwise. */
  quote: string | null;
  /** True right after a dot, so the next identifier is a member read. */
  afterDot: boolean;
}

const readString = (stream: StringStream, state: CelParserState): void => {
  while (!stream.eol()) {
    const char = stream.next();

    if (char === '\\') {
      stream.next();
      continue;
    }

    if (char === state.quote) {
      state.quote = null;
      return;
    }
  }
};

/**
 * Tokenises enough CEL to colour it and to point at member reads.
 *
 * It is a stream parser, not a grammar: the authority on whether an expression
 * holds is `analyzeCelExpression` plus the sensor engine, and this only mirrors
 * their vocabulary so the picture matches the verdict.
 */
export const celStreamParser: StreamParser<CelParserState> = {
  name: 'cel',
  startState: () => ({ quote: null, afterDot: false }),
  token: (stream, state) => {
    if (stream.eatSpace()) {
      return null;
    }

    if (state.quote !== null) {
      readString(stream, state);

      return 'string';
    }

    const char = stream.peek();

    if (char === '"' || char === "'") {
      state.quote = stream.next() ?? null;
      state.afterDot = false;
      readString(stream, state);

      return 'string';
    }

    if (stream.match(/^(?:0[xX][0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/)) {
      state.afterDot = false;

      return 'number';
    }

    if (stream.eat('.')) {
      state.afterDot = true;

      return 'punctuation';
    }

    if (stream.match(/^(?:==|!=|<=|>=|&&|\|\||[<>!+\-*/%?:])/)) {
      state.afterDot = false;

      return 'operator';
    }

    if (stream.match(/^[()[\]{},]/)) {
      state.afterDot = false;

      return 'punctuation';
    }

    if (stream.match(/^[A-Za-z_][A-Za-z0-9_]*/)) {
      const word = stream.current();
      const member = state.afterDot;

      state.afterDot = false;

      if (member) {
        return 'propertyName';
      }

      if (macros.has(word)) {
        return 'keyword';
      }

      if (wordOperators.has(word)) {
        return 'operator';
      }

      if (atoms.has(word)) {
        return 'atom';
      }

      if (types.has(word)) {
        return 'typeName';
      }

      return 'variableName';
    }

    stream.next();
    state.afterDot = false;

    return 'invalid';
  },
};

export const celLanguage = StreamLanguage.define(celStreamParser);

/**
 * A light palette that matches the inspector's ink and accent colours.
 *
 * The modeler reads formulas beside contracts, so the code block stays quiet:
 * keywords and aliases carry the structure, and nothing is louder than a
 * blocking finding.
 */
export const celHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--color-code-keyword)', fontWeight: '600' },
  { tag: tags.operator, color: 'var(--color-destructive)' },
  { tag: tags.atom, color: 'var(--color-warning)', fontWeight: '600' },
  { tag: tags.typeName, color: 'var(--color-primary)' },
  { tag: tags.variableName, color: 'var(--color-primary)', fontWeight: '600' },
  { tag: tags.propertyName, color: 'var(--color-foreground)' },
  { tag: tags.string, color: 'var(--color-success)' },
  { tag: tags.number, color: 'var(--color-primary)' },
  { tag: tags.punctuation, color: 'var(--color-muted-foreground)' },
  {
    tag: tags.invalid,
    color: 'var(--color-destructive)',
    textDecoration: 'underline wavy',
  },
]);

export const celHighlighting = syntaxHighlighting(celHighlightStyle);
