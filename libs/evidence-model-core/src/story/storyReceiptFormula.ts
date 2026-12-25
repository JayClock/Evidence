import { compileCelExpression } from '@evidence/cel';
import {
  ParseError,
  resolveCelReference,
  walkCelAst,
  type ASTNode,
} from '@evidence/cel/ast';

function expressionKey(ast: ASTNode) {
  return JSON.stringify(ast, (_key, value: unknown) => {
    if (typeof value === 'bigint') return { integer: String(value) };
    if (value && typeof value === 'object' && 'op' in value && 'args' in value)
      return [value.op, value.args];
    return value;
  });
}

function receiptAst(expression: string) {
  try {
    const ast = compileCelExpression(expression).expr.ast;
    if (ast.op !== 'map') return ast;
    const value = ast.args.find(
      ([key]) => key.op === 'value' && key.args === 'minorUnits',
    )?.[1];
    if (value?.op === 'call' && value.args[0] === 'dyn')
      return value.args[1][0];
    return value;
  } catch (error) {
    if (error instanceof ParseError) return undefined;
    throw error;
  }
}

/** Stable identity for equivalent business stages expressed as the same CEL subtree. */
export function receiptExpressionKey(expression: string): string | undefined {
  const ast = receiptAst(expression);
  return ast && expressionKey(ast);
}

type OperandLabel = (
  binding: string,
  attribute: string,
  member?: string,
) => string | undefined;

/** Display a subset of evaluated CEL and name identical, separately evaluated stages. */
export function storyReceiptFormula(
  expression: string,
  operand: OperandLabel,
  intermediate?: (key: string) => string | undefined,
): string | undefined {
  const ast = receiptAst(expression);
  if (!ast) return;
  const scope = new Map();
  const render = (node: ASTNode, nested = false): string | undefined => {
    if (node !== ast) {
      const replacement = intermediate?.(expressionKey(node));
      if (replacement) return replacement;
    }
    switch (node.op) {
      case '.': {
        const reference = resolveCelReference(node, scope);
        const [field, member, ...rest] = reference?.members ?? [];
        if (reference && field && !rest.length)
          return operand(reference.root, field.name, member?.name);
        return;
      }
      case 'rcall': {
        const [operation, receiver, args] = node.args;
        if (operation !== 'sum' || args.length || receiver.op !== 'rcall')
          return;
        const [map, filter, [binder, body]] = receiver.args;
        if (
          map !== 'map' ||
          filter.op !== 'rcall' ||
          binder?.op !== 'id' ||
          !body
        )
          return;
        const [method, collection] = filter.args;
        if (method !== 'filter' || collection.op !== 'id') return;
        const projection =
          body.op === 'call' && body.args[0] === 'int' ? body.args[1][0] : body;
        const read = projection && resolveCelReference(projection, scope);
        if (!read || read.root !== binder.args) return;
        const [field, member, ...rest] = read.members;
        if (!field || rest.length) return;
        const label = operand(collection.args, field.name, member?.name);
        return label ? `合计纳入的${label}` : undefined;
      }
      case 'call': {
        const [name, args] = node.args;
        if ((name === 'int' || name === 'dyn') && args.length === 1)
          return render(args[0]!, nested);
        return;
      }
      case 'value':
        if (typeof node.args === 'number' || typeof node.args === 'bigint')
          return String(node.args);
        return;
      case '?:': {
        const [condition, yes, no] = node.args.map((value) => render(value));
        if (condition && yes && no) {
          const text = `若 ${condition}，取 ${yes}；否则取 ${no}`;
          return nested ? `（${text}）` : text;
        }
        return;
      }
      case '&&':
      case '||':
      case '+':
      case '-':
      case '*':
      case '/':
      case '>':
      case '>=':
      case '<':
      case '<=':
      case '==': {
        const [left, right] = node.args.map((value) => render(value, true));
        if (!left || !right) return;
        const symbol = {
          '&&': '且',
          '||': '或',
          '+': '+',
          '-': '−',
          '*': '×',
          '/': '÷',
          '>': '>',
          '>=': '≥',
          '<': '<',
          '<=': '≤',
          '==': '=',
        }[node.op];
        const text = `${left} ${symbol} ${right}`;
        return nested ? `(${text})` : text;
      }
      default:
        return;
    }
  };
  return render(ast);
}

export function receiptFilterLabel(
  expression: string,
  operand: OperandLabel,
): string | undefined {
  const ast = receiptAst(expression);
  if (!ast) return;
  let filter: string | undefined;
  let ambiguous = false;
  walkCelAst(ast, (node, scope) => {
    if (node.op !== 'rcall') return;
    const [method, receiver, [binder, predicate]] = node.args;
    if (
      method !== 'filter' ||
      receiver.op !== 'id' ||
      scope.has(receiver.args) ||
      binder?.op !== 'id' ||
      !predicate
    )
      return;
    const rendered = storyReceiptFormula(
      expression.slice(predicate.start, predicate.end),
      (binding, field, member) =>
        operand(
          binding === binder.args ? receiver.args : binding,
          field,
          member,
        ),
    );
    if (filter && filter !== rendered) ambiguous = true;
    filter = rendered;
  });
  return ambiguous ? undefined : filter;
}
