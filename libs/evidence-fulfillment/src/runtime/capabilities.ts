import { validateTypedValue } from '@evidence/cel';
import { compactCanonicalJson, isJsonValue } from '@evidence/schema';
import {
  fixedProblem,
  type ProblemResponse,
} from '@evidence/delivery-contracts';
import type { DeliveryCapabilityRequirement } from '../delivery/capabilities.js';
import type {
  CapabilityProvider,
  CapabilityRegistry,
  DispatchCommand,
  DispatchResult,
  FactInstance,
  RuntimePorts,
} from './types.js';

type Failure = Extract<DispatchResult, { ok: false }>;
function providerFor(
  port: CapabilityProvider | CapabilityRegistry | undefined,
  roleRef: string,
  roleKey: string,
) {
  if (!port) return undefined;
  if (typeof port.invoke === 'function') return port as CapabilityProvider;
  const registry = port as CapabilityRegistry;
  return Object.hasOwn(registry, roleRef)
    ? registry[roleRef]
    : Object.hasOwn(registry, roleKey)
      ? registry[roleKey]
      : undefined;
}

export function invokeCapabilities(
  operations: readonly DeliveryCapabilityRequirement[],
  ports: RuntimePorts,
  command: DispatchCommand,
  values: Record<string, unknown>,
  ancestors: readonly FactInstance[],
  asOf: string,
): Failure | undefined {
  for (const contract of operations) {
    const { roleRef, roleKey, operation } = contract;
    const fail = (
      problem: ProblemResponse<Failure['code']>,
      message: string,
      detail?: { errorCode: string; retryable?: boolean },
    ): Failure => ({
      ok: false,
      ...problem,
      message,
      capabilityRef: { roleRef, operation, ...detail },
      ruleOutcomes: [],
    });
    const violation = (message: string) =>
      fail(fixedProblem('capability.contractViolation'), message);
    const inputs: Record<string, unknown> = {};
    for (const field of contract.inputs) {
      const name = field.name;
      const value =
        name === 'as_of'
          ? asOf
          : Object.hasOwn(values, name)
            ? values[name]
            : ancestors.find((f) => Object.hasOwn(f.values, name))?.values[
                name
              ];
      if (value === undefined && !field.required) continue;
      if (value === undefined || validateTypedValue(value, field.valueType))
        return fail(
          fixedProblem('input.invalid'),
          `Invalid capability input '${roleKey}.${operation}.${name}'.`,
        );
      inputs[name] = structuredClone(value);
    }
    const injected = command.injectedCapabilityResults;
    let result =
      injected?.[`${roleRef}.${operation}`] ??
      injected?.[`${roleKey}.${operation}`];
    if (!result) {
      const provider = providerFor(ports.capabilities, roleRef, roleKey);
      if (!provider)
        return fail(
          fixedProblem('capability.missingProvider'),
          `Missing provider for '${roleKey}.${operation}'.`,
        );
      const idempotencyKey =
        contract.idempotency === 'idempotency-key'
          ? compactCanonicalJson([
              command.entityRef,
              [...new Set(command.parentInstanceIds)].sort(),
              roleRef,
              operation,
              asOf,
            ])
          : contract.idempotency === 'natural-key'
            ? compactCanonicalJson([roleRef, operation, inputs])
            : undefined;
      try {
        result = provider.invoke({
          roleRef,
          roleKey,
          operation,
          asOf,
          inputs,
          ...(idempotencyKey !== undefined && { idempotencyKey }),
        });
      } catch {
        return violation(
          `Provider for '${roleKey}.${operation}' failed without a declared result.`,
        );
      }
    }
    if (result?.ok === false) {
      if (
        typeof result.errorCode !== 'string' ||
        (result.message !== undefined && typeof result.message !== 'string')
      )
        return violation('Invalid capability error response.');
      const error = contract.errors.find((e) => e.code === result.errorCode);
      if (!error)
        return violation(`Undeclared capability error '${result.errorCode}'.`);
      return fail(
        { status: error.httpStatus, code: 'capability.rejected' },
        result.message ?? error.label,
        { errorCode: error.code, retryable: error.retryable },
      );
    }
    if (
      result?.ok !== true ||
      !result.outputs ||
      typeof result.outputs !== 'object' ||
      Array.isArray(result.outputs) ||
      !isJsonValue(result.outputs)
    )
      return violation('Invalid capability response.');
    const outputs = result.outputs;
    if (
      Object.keys(outputs).some(
        (name) => !contract.outputs.some((f) => f.name === name),
      )
    )
      return violation('Undeclared capability output.');
    for (const field of contract.outputs) {
      if (
        !Object.hasOwn(outputs, field.name)
          ? field.required
          : validateTypedValue(outputs[field.name], field.valueType)
      )
        return violation(`Invalid capability output '${field.name}'.`);
    }
    for (const { attribute, output, required } of contract.bindings) {
      if (Object.hasOwn(outputs, output))
        values[attribute] = structuredClone(outputs[output]);
      else if (required)
        return violation(
          `Missing output for required attribute '${attribute}'.`,
        );
    }
  }
  return undefined;
}
