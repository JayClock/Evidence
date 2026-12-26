import { digestOf } from '@evidence/model-core';
import { decodeUriJsonPointerSegment, isRecord } from '@evidence/schema';
import { AcceptancePlanError } from './acceptancePlanError.js';
import type { AcceptancePlanFlow } from './acceptancePlanSchema.js';

const schemaPositions = {
  properties: 'schemaMap',
  $defs: 'schemaMap',
  definitions: 'schemaMap',
  patternProperties: 'schemaMap',
  dependentSchemas: 'schemaMap',
  allOf: 'schema',
  anyOf: 'schema',
  oneOf: 'schema',
  prefixItems: 'schema',
  items: 'schema',
  additionalProperties: 'schema',
  additionalItems: 'schema',
  contains: 'schema',
  not: 'schema',
  if: 'schema',
  then: 'schema',
  else: 'schema',
  propertyNames: 'schema',
  unevaluatedProperties: 'schema',
  unevaluatedItems: 'schema',
  contentSchema: 'schema',
} satisfies Record<string, Position>;
const responsePositions = {
  schema: 'schema',
  content: 'responseMap',
  headers: 'responseMap',
  links: 'responseMap',
  encoding: 'responseMap',
} satisfies Record<string, Position>;
type Position = 'schema' | 'schemaMap' | 'response' | 'responseMap';

function member(value: unknown, key: string): unknown {
  return value && typeof value === 'object' && Object.hasOwn(value, key)
    ? Reflect.get(value, key)
    : undefined;
}

/** Bind the executable response contracts. Examples can be added or hoisted
 * during publication without changing the response validators. */
export function openApiResponseDigests(
  openApi: object,
  flows: readonly AcceptancePlanFlow[],
): Record<string, string> {
  const paths = member(openApi, 'paths');
  const bindings = new Map<string, string>();
  const byFlow = new Map(flows.map((flow) => [flow.id, flow]));
  const referenceTargets = new Map<
    string,
    { digest: string; refs: Set<string> }
  >();

  function visit(
    value: unknown,
    position: Position,
    reference: (ref: unknown, position: Position) => void,
  ): unknown {
    if (Array.isArray(value))
      return value.map((item) => visit(item, position, reference));
    if (!isRecord(value)) return value;
    const entries: [string, unknown][] = [];
    for (const [key, child] of Object.entries(value)) {
      if (position === 'schemaMap' || position === 'responseMap') {
        entries.push([
          key,
          visit(
            child,
            position === 'schemaMap' ? 'schema' : 'response',
            reference,
          ),
        ]);
        continue;
      }
      if (key === 'example' || key === 'examples') continue;
      if (key === '$ref' || key === '$dynamicRef') reference(child, position);
      const positions: Readonly<Record<string, Position>> =
        position === 'schema' ? schemaPositions : responsePositions;
      const childPosition = Object.hasOwn(positions, key)
        ? positions[key]
        : undefined;
      entries.push([
        key,
        childPosition ? visit(child, childPosition, reference) : child,
      ]);
    }
    return Object.fromEntries(entries);
  }

  const fail = (detail: string): never => {
    throw new AcceptancePlanError('BINDING', detail);
  };
  function digestResponses(responses: unknown) {
    if (!isRecord(responses)) return fail('Missing OpenAPI responses');
    const reached = new Map<string, string>();
    function collect(ref: unknown, position: Position, pending: Set<string>) {
      if (typeof ref !== 'string' || !ref.startsWith('#/'))
        return fail('Expected a document-local OpenAPI response reference');
      const key = JSON.stringify([position, ref]);
      pending.add(key);
      if (referenceTargets.has(key)) return;
      let target: unknown = openApi;
      try {
        for (const segment of ref.slice(2).split('/'))
          target = member(target, decodeUriJsonPointerSegment(segment));
      } catch {
        return fail('Invalid OpenAPI response reference');
      }
      if (
        !isRecord(target) &&
        !(position === 'schema' && typeof target === 'boolean')
      )
        return fail(`Unresolved OpenAPI response reference ${ref}`);
      const refs = new Set<string>();
      // Register before visiting so recursive schemas remain finite.
      const binding = { refs, digest: '' };
      referenceTargets.set(key, binding);
      binding.digest = digestOf(
        visit(target, position, (next, child) => collect(next, child, refs)),
      );
    }
    const pending = new Set<string>();
    const content = visit(responses, 'responseMap', (ref, position) =>
      collect(ref, position, pending),
    );
    for (const key of pending) {
      const { digest, refs } = referenceTargets.get(key)!;
      reached.set(key, digest);
      for (const dependency of refs) pending.add(dependency);
    }
    return digestOf({ content, references: Object.fromEntries(reached) });
  }

  function bind(
    path: string,
    method: string,
    operation: unknown,
    expectedId?: string,
  ) {
    const id = member(operation, 'operationId');
    if (
      typeof id !== 'string' ||
      (expectedId !== undefined && id !== expectedId)
    )
      return fail(
        `OpenAPI operation does not match ${method.toUpperCase()} ${path}`,
      );
    const key = JSON.stringify([path, method]);
    if (!bindings.has(key))
      bindings.set(
        key,
        digestOf([id, digestResponses(member(operation, 'responses'))]),
      );
  }

  function bindRead(path: string) {
    const operation = member(member(paths, path), 'get');
    if (operation !== undefined) bind(path, 'get', operation);
  }

  for (const flow of flows) {
    const pollResults = new Set<string>();
    for (const { route, provenance, occurrenceId, asyncPoll } of flow.steps) {
      const operations = member(paths, route.path);
      const method = route.method.toLowerCase();
      if (
        provenance.purpose === 'negative' &&
        flow.derivation?.rule === 'method.notAllowed'
      ) {
        const { sourceFlowId, sourceStepRef } = flow.derivation;
        const source = byFlow
          .get(sourceFlowId)
          ?.steps.find(({ occurrenceId }) => occurrenceId === sourceStepRef);
        const original = source?.route.method.toLowerCase();
        if (!original || member(operations, method) !== undefined)
          return fail(
            `OpenAPI method probe does not match ${flow.id}/${route.id}`,
          );
        bind(
          route.path,
          original,
          member(operations, original),
          route.operationId,
        );
      } else {
        bind(route.path, method, member(operations, method), route.operationId);
      }
      if (asyncPoll) {
        bindRead(route.itemPath);
        for (const result of asyncPoll.results)
          pollResults.add(result.afterStepRef);
      }
      if (pollResults.has(occurrenceId)) bindRead(route.itemPath);
    }
  }
  return Object.fromEntries(bindings);
}
