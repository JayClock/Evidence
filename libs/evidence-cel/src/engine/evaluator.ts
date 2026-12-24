import type { ParseResult } from '@marcbachmann/cel-js';

import { isTimestampText } from '@evidence/schema';
import { walkCelAst } from './ast.js';
import { createCelEnvironment } from './environment.js';

const environment = createCelEnvironment({ unlistedVariablesAreDyn: true });

/** Built-in type constants and namespaces are not business bindings. */
export const isCelBuiltin = (name: string): boolean =>
  environment.hasVariable(name);

export interface CompiledCel {
  readonly source: string;
  /** The library's reusable expression and native AST, without an adapter tree. */
  readonly expr: ParseResult;
  evaluate(activation: Readonly<Record<string, unknown>>): unknown;
  identifiers(): readonly string[];
}

/** Native parser/evaluation errors retain their source ranges and causes. */
export const compileCelExpression = (source: string): CompiledCel => {
  const expr = environment.parse(source);
  return {
    source,
    expr,
    evaluate: (activation) =>
      expr(
        Object.fromEntries(
          Object.entries(activation).map(([name, value]) => [
            name,
            isTimestampText(value) ? new Date(value) : value,
          ]),
        ),
      ),
    identifiers: () => {
      const identifiers = new Set<string>();
      walkCelAst(expr.ast, (node, scope) => {
        if (
          node.op === 'id' &&
          !scope.has(node.args) &&
          !isCelBuiltin(node.args)
        ) {
          identifiers.add(node.args);
        }
      });
      return [...identifiers];
    },
  };
};

export const evaluateCelExpression = (
  source: string,
  activation: Readonly<Record<string, unknown>>,
): unknown => compileCelExpression(source).evaluate(activation);
