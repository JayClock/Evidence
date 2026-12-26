import {
  isTimestampText,
  isRuleClockBinding,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence/schema';

import { celValueToJson, prepareTypedValue } from '../values/codec.js';
import { validateTypedValue } from '../values/validate.js';
import { compileCelExpression } from './evaluator.js';

export interface ExampleRuleInputs {
  /** Alias -> concrete modeled values (or list of values for a many binding). */
  readonly bindings: Readonly<Record<string, unknown>>;
  readonly asOf: string;
  /** Single evidence refs the caller has established may be absent at this step. */
  readonly absentEvidenceRefs?: ReadonlySet<string>;
}

/** Prepares a complete, isolated CEL activation from resolved example facts. */
export function prepareRuleExample(
  model: DomainModelDocument,
  rule: RuleAST,
  inputs: ExampleRuleInputs,
): Record<string, unknown> {
  const fail = (message: string): never => {
    throw new Error(`${rule.id}: ${message}`);
  };
  if (!isTimestampText(inputs.asOf)) fail('asOf must be an RFC 3339 timestamp');
  const activation: Record<string, unknown> = {};
  for (const alias of Object.keys(inputs.bindings)) {
    if (!(alias in rule.bindings)) fail(`unknown binding '${alias}'`);
  }
  for (const [alias, binding] of Object.entries(rule.bindings)) {
    let value = inputs.bindings[alias];
    if ('type' in binding) {
      if (isRuleClockBinding(alias, binding)) {
        if (value !== undefined && value !== inputs.asOf)
          fail(`'${alias}' must use asOf`);
        value = inputs.asOf;
      }
      if (value === undefined) fail(`missing binding '${alias}'`);
      activation[alias] = prepareTypedValue(
        value,
        binding.type,
        `${rule.id}: ${alias}`,
      );
      continue;
    }
    const entity = model.entities.find((item) => item.id === binding.ref);
    if (entity === undefined) fail(`unknown entity '${binding.ref}'`);
    const convert = (item: unknown): Record<string, unknown> => {
      if (item === null || typeof item !== 'object' || Array.isArray(item))
        fail(`'${alias}' requires entity values`);
      const result: Record<string, unknown> = {};
      for (const [name, field] of Object.entries(
        item as Record<string, unknown>,
      )) {
        const type =
          entity?.attributes?.find((attribute) => attribute.name === name)
            ?.valueType ?? 'dynamic';
        result[name] = prepareTypedValue(
          field,
          type,
          `${rule.id}: ${alias}.${name}`,
        );
      }
      return result;
    };
    if (binding.cardinality === 'many') {
      if (!Array.isArray(value)) fail(`'${alias}' requires a list`);
      activation[alias] = (value as unknown[]).map(convert);
    } else if (value === null && inputs.absentEvidenceRefs?.has(binding.ref)) {
      activation[alias] = null;
    } else activation[alias] = convert(value);
  }
  return activation;
}

/** Evaluates an activation and returns the resulting modeled JSON value. */
export function evaluatePreparedRuleExample(
  rule: RuleAST,
  activation: Record<string, unknown>,
): unknown {
  try {
    const compiled = compileCelExpression(rule.expression);
    const value = celValueToJson(compiled.evaluate(activation));
    const problem = validateTypedValue(value, rule.resultType);
    if (problem !== null) throw new Error(`result ${problem}`);
    // CEL must not leak undefined, non-finite values or private runtime classes.
    const json = JSON.stringify(value, (_key, item: unknown) => {
      if (
        item === undefined ||
        typeof item === 'bigint' ||
        (typeof item === 'number' && !Number.isFinite(item))
      )
        throw new Error('result is not JSON');
      return item;
    });
    return JSON.parse(json);
  } catch (error) {
    throw new Error(
      `${rule.id}: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

/** Compile-time oracle for callers with resolved example bindings. */
export function evaluateRuleOnExample(
  model: DomainModelDocument,
  rule: RuleAST,
  inputs: ExampleRuleInputs,
): unknown {
  return evaluatePreparedRuleExample(
    rule,
    prepareRuleExample(model, rule, inputs),
  );
}
