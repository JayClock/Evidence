import { compileCelExpression } from '@evidence/cel';
import { ParseError, type ASTNode } from '@evidence/cel/ast';
import type { RuleAST } from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';
import { matchesRuleBinding } from '../trace/ruleEvaluation.js';

type CompletionRule = Extract<RuleAST, { kind: 'completion' | 'breach' }>;

type FactRead = {
  readonly entityRef: string;
  readonly many: boolean;
  readonly fieldName?: string;
};

type Scope = ReadonlyMap<string, FactRead | undefined>;

function factRead(
  rule: CompletionRule,
  node: ASTNode,
  scope: Scope,
): FactRead | undefined {
  if (node.op === 'id') {
    if (scope.has(node.args)) return scope.get(node.args);
    const binding = Object.hasOwn(rule.bindings, node.args)
      ? rule.bindings[node.args]
      : undefined;
    if (binding && 'ref' in binding)
      return { entityRef: binding.ref, many: binding.cardinality === 'many' };
    return;
  }
  if (node.op !== '.' && node.op !== '[]') return;
  const [object, member] = node.args;
  const fieldName =
    typeof member === 'string'
      ? member
      : member.op === 'value' && typeof member.args === 'string'
        ? member.args
        : undefined;
  if (!fieldName) return;
  const fact = factRead(rule, object, scope);
  if (fact && !fact.many && fact.fieldName === undefined)
    return { ...fact, fieldName };
  return undefined;
}

interface CompletionEquality {
  readonly confirmationField: string;
  readonly requestField: string;
}

/** Read positive equality tests that are required by a completion predicate. */
export function completionEqualities(
  graph: DomainGraph,
  rule: CompletionRule,
  requestRef: string,
): readonly CompletionEquality[] {
  let ast: ASTNode;
  try {
    ast = compileCelExpression(rule.expression).expr.ast;
  } catch (error) {
    if (error instanceof ParseError) return [];
    throw error;
  }
  const pairs: CompletionEquality[] = [];
  const confirmationRef = rule.trigger.subjectRef;
  const visit = (node: ASTNode, scope: Scope) => {
    if (node.op === '&&') {
      for (const branch of node.args) visit(branch, scope);
    } else if (node.op === '==') {
      const left = factRead(rule, node.args[0], scope);
      const right = factRead(rule, node.args[1], scope);
      if (!left?.fieldName || !right?.fieldName) return;
      const requestOnLeft = left.entityRef === requestRef;
      const request = requestOnLeft ? left : right;
      const confirmation = requestOnLeft ? right : left;
      if (
        request.entityRef === requestRef &&
        confirmation.entityRef !== requestRef &&
        matchesRuleBinding(graph, confirmationRef, confirmation.entityRef)
      ) {
        pairs.push({
          confirmationField: requestOnLeft ? right.fieldName : left.fieldName,
          requestField: requestOnLeft ? left.fieldName : right.fieldName,
        });
      }
    } else if (node.op === 'rcall') {
      const [method, receiver, args] = node.args;
      const [binder, binding, body] = args;
      if (binder?.op !== 'id' || !binding) return;
      if (
        method === 'bind' &&
        receiver.op === 'id' &&
        receiver.args === 'cel' &&
        !scope.has('cel') &&
        !Object.hasOwn(rule.bindings, 'cel') &&
        args.length === 3 &&
        body
      ) {
        const nested = new Map(scope);
        nested.set(binder.args, factRead(rule, binding, scope));
        visit(body, nested);
      } else if (
        (method === 'exists' || method === 'exists_one' || method === 'all') &&
        args.length === 2
      ) {
        const collection = factRead(rule, receiver, scope);
        if (!collection?.many || collection.entityRef === requestRef) return;
        const nested = new Map(scope);
        nested.set(binder.args, { ...collection, many: false });
        visit(binding, nested);
      }
    }
  };
  visit(ast, new Map());
  return pairs;
}
