import { compileCelExpression, type ExampleRuleInputs } from '@evidence/cel';
import { walkCelAst } from '@evidence/cel/ast';
import type { RuleAST } from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';
import { executeRule, type RuleFact } from '../trace/ruleEvaluation.js';
import type { StoryReceiptFieldTrace } from '../trace/types.js';
import { extractRuleAttributeAccesses } from '../validation/traceability.js';
import { receiptExpressionKey } from './storyReceiptFormula.js';

/** Filter each recorded member with the same CEL predicate used by the executed rule. */
export function traceReceiptDerivation(
  graph: DomainGraph,
  rule: RuleAST,
  input: ExampleRuleInputs,
  facts: readonly (RuleFact & { stepRef: string })[],
): StoryReceiptFieldTrace {
  const filters = new Map<string, Set<string>>();
  walkCelAst(compileCelExpression(rule.expression).expr.ast, (node, scope) => {
    if (node.op !== 'rcall') return;
    const [method, receiver] = node.args;
    if (method !== 'filter' || receiver.op !== 'id' || scope.has(receiver.args))
      return;
    const expression = rule.expression.slice(node.start, node.end);
    const expressions = filters.get(receiver.args) ?? new Set<string>();
    expressions.add(expression);
    filters.set(receiver.args, expressions);
  });
  const membership = new Map<string, Map<unknown, boolean>>();
  for (const [binding, expressions] of filters) {
    const items = input.bindings[binding];
    if (expressions.size !== 1 || !Array.isArray(items)) continue;
    const [expression] = expressions;
    const check: RuleAST = {
      ...rule,
      expression: `size(${expression}) == 1`,
      resultType: 'bool',
    };
    const results = new Map<unknown, boolean>();
    const ast = compileCelExpression(expression!).expr.ast;
    if (ast.op !== 'rcall') continue;
    const [method, receiver, [binder, predicate]] = ast.args;
    if (
      method !== 'filter' ||
      receiver.op !== 'id' ||
      binder?.op !== 'id' ||
      !predicate
    )
      continue;
    let referencesFullCollection = false;
    walkCelAst(predicate, (node, scope) => {
      if (
        node.op === 'id' &&
        node.args === binding &&
        binder.args !== binding &&
        !scope.has(binding)
      )
        referencesFullCollection = true;
    });
    if (referencesFullCollection) continue;
    for (const item of items) {
      const { value } = executeRule(graph, check, () => ({
        ...input,
        bindings: { ...input.bindings, [binding]: [item] },
      }));
      if (typeof value === 'boolean') results.set(item, value);
    }
    if (results.size === items.length) membership.set(binding, results);
  }
  const operands = extractRuleAttributeAccesses(rule).accesses.flatMap(
    ({ binding, attribute }) => {
      const bound = input.bindings[binding];
      return facts.flatMap(({ stepRef, entityRef, values }) => {
        if (
          values !== bound &&
          !(Array.isArray(bound) && bound.includes(values))
        )
          return [];
        if (!Object.hasOwn(values, attribute)) return [];
        const included = membership.get(binding)?.get(values);
        return [
          {
            ref: stepRef,
            entityRef,
            attribute,
            binding,
            value: values[attribute],
            included,
          },
        ];
      });
    },
  );
  return {
    kind: 'derivation',
    ruleRef: rule.id,
    operands,
    expressionKey: receiptExpressionKey(rule.expression),
  };
}
