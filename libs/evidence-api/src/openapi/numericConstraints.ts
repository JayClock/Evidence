import {
  celValueToJson,
  compileCelExpression,
  type CompiledCel,
} from '@evidence/cel';
import type { DeliveryRoute } from '../projection/routes.js';
import { ruleRejectionContract } from '@evidence/schema';

type Node = CompiledCel['expr']['ast'];
type Constraints = {
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  default?: number;
};

function literal(node: Node): number | undefined {
  if (node.op === '-_') {
    const value = literal(node.args);
    return value === undefined ? undefined : -value;
  }
  if (node.op !== 'value') return;
  const value = celValueToJson(node.args);
  if (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= Number.MAX_SAFE_INTEGER
  )
    return value;
  return undefined;
}

/** Only unconditional comparisons against a literal constrain every successful instance. */
export function numericConstraints(route: DeliveryRoute) {
  const result = new Map<string, Constraints>();
  const types = new Map(
    route.outputFields.map((field) => [field.name, field.valueType]),
  );
  const update = (
    name: string,
    value: number,
    side: 'minimum' | 'maximum' | 'default',
    strict = false,
  ) => {
    const type = types.get(name);
    if (!type || !['int', 'uint', 'decimal', 'double'].includes(type)) return;
    const integer = type === 'int' || type === 'uint';
    const limits = result.get(name) ?? {};
    result.set(name, limits);
    if (side === 'default') {
      if (
        (!integer || Number.isSafeInteger(value)) &&
        (type !== 'uint' || value >= 0)
      )
        limits.default = value;
      return;
    }
    const lower = side === 'minimum';
    if (integer) {
      value = lower
        ? strict
          ? Math.floor(value) + 1
          : Math.ceil(value)
        : strict
          ? Math.ceil(value) - 1
          : Math.floor(value);
      if (!Number.isSafeInteger(value)) return;
      if (type === 'uint' && lower) value = Math.max(value, 0);
    }
    const key =
      strict && !integer
        ? lower
          ? 'exclusiveMinimum'
          : 'exclusiveMaximum'
        : side;
    limits[key] = lower
      ? Math.max(limits[key] ?? value, value)
      : Math.min(limits[key] ?? value, value);
  };
  for (const rule of route.rules) {
    const derived = rule.kind === 'derivation';
    if (
      !derived &&
      (!ruleRejectionContract(rule.kind) ||
        rule.trigger?.subjectRef !== route.entityRef)
    )
      continue;
    let ast: Node;
    try {
      ast = compileCelExpression(rule.expression).expr.ast;
    } catch {
      // Draft diagnostics own invalid expressions.
      continue;
    }
    if (derived) {
      const value = literal(ast);
      if (value !== undefined && rule.target?.entityRef === route.entityRef)
        update(rule.target.attribute, value, 'default');
      continue;
    }
    const visit = (node: Node): void => {
      if (node.op === '&&') return node.args.forEach(visit);
      if (
        node.op !== '>' &&
        node.op !== '>=' &&
        node.op !== '<' &&
        node.op !== '<=' &&
        node.op !== '=='
      )
        return;
      const [left, right] = node.args;
      const reversed = left.op !== '.';
      const field = reversed ? right : left;
      const value = literal(reversed ? left : right);
      if (value === undefined || field.op !== '.' || field.args[0].op !== 'id')
        return;
      const binding = rule.bindings[field.args[0].args];
      if (
        !binding ||
        !('ref' in binding) ||
        binding.ref !== route.entityRef ||
        binding.cardinality === 'many'
      )
        return;
      const name = field.args[1];
      if (node.op === '==') {
        update(name, value, 'minimum');
        update(name, value, 'maximum');
      } else
        update(
          name,
          value,
          node.op.startsWith('>') !== reversed ? 'minimum' : 'maximum',
          node.op.length === 1,
        );
    };
    visit(ast);
  }
  return result;
}
