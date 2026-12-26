import {
  compactCanonicalJson,
  digestBytes,
  decodeUriJsonPointerSegment,
} from '@evidence/schema';
import type { DeliveryProjectionPolicy } from '@evidence/delivery-contracts';
import { lifecycleHeaders } from '../hypermedia/discovery.js';
import { resolveOpenApiPathItem } from '../openapi/contractDocument.js';
import { visitContractReferences } from '../openapi/contractReferences.js';
import type { DeliveryContract } from '../openapi/contractBuilder.js';
import type { OperationObject } from 'openapi3-ts/oas31';

export type RemovalDecision =
  | { confirm: string }
  | { sunset: string }
  | { review: (operations: string[], digest: string) => void };

/** Preserve only components reachable from retired operations. Never re-weave their links. */
function retainComponents(
  previous: DeliveryContract,
  next: DeliveryContract,
  operation: OperationObject,
) {
  const retain = (ref: string) => {
    const match = /^#\/components\/([^/]+)\/([^/]+)/.exec(ref);
    if (!match) return;
    const kind = decodeUriJsonPointerSegment(match[1]!);
    const key = decodeUriJsonPointerSegment(match[2]!);
    const previousComponents = previous.components as
      | Record<string, Record<string, unknown>>
      | undefined;
    if (!previousComponents || !Object.hasOwn(previousComponents, kind)) return;
    const source = previousComponents[kind];
    if (!source || !Object.hasOwn(source, key)) return;
    const components = next.components as Record<
      string,
      Record<string, unknown>
    >;
    const retained = (components[kind] ??= {});
    if (Object.hasOwn(retained, key)) return;
    Object.defineProperty(retained, key, {
      value: source[key],
      enumerable: true,
      configurable: true,
      writable: true,
    });
    visitContractReferences(
      source[key],
      kind === 'schemas'
        ? 'schema'
        : kind === 'examples'
          ? 'example'
          : kind === 'links'
            ? 'link'
            : 'oas',
      retain,
    );
  };
  visitContractReferences(operation, 'oas', retain);
}

/** Only used at the release boundary. Draft projection always follows the current stories. */
export function protectStoryRemovals(
  previous: DeliveryContract,
  next: DeliveryContract,
  policy: DeliveryProjectionPolicy,
  decision?: RemovalDecision,
): DeliveryContract {
  const removed = Object.entries(previous.paths ?? {}).flatMap(
    ([path, item]) => {
      const resolved = resolveOpenApiPathItem(previous, item) as typeof item;
      return (['get', 'post', 'put', 'patch', 'delete'] as const).flatMap(
        (method) => {
          const operation = resolved[method];
          return operation && !next.paths[path]?.[method]
            ? [{ path, method, operation }]
            : [];
        },
      );
    },
  );
  const operations = removed
    .map(({ method, path }) => `${method.toUpperCase()} ${path}`)
    .sort();
  const digest = digestBytes(compactCanonicalJson([previous, next]));
  if (decision && 'review' in decision) {
    decision.review(operations, digest);
    return next;
  }
  if (decision && 'confirm' in decision) {
    if (decision.confirm !== digest)
      throw new Error(
        'API_CONTRACT_STORY_REMOVED: 契约已变更，请重新运行 evidence diff --review-removals',
      );
    return next;
  }
  if (!removed.length) return next;
  if (!decision && removed.some(({ operation }) => !operation.deprecated))
    throw new Error(
      `API_CONTRACT_STORY_REMOVED: ${operations.join(', ')}\n运行 evidence diff --review-removals 核对下线清单，或用 evidence export --deprecate-removed <ISO日期> 保留兼容接口。`,
    );
  const result = structuredClone(next);
  for (const { method, path, operation } of removed) {
    const shell = structuredClone(operation);
    if (!shell.deprecated && decision) {
      const deprecation =
        policy.hypermedia.deprecation ?? new Date().toISOString();
      if (
        !Number.isFinite(Date.parse(decision.sunset)) ||
        Date.parse(decision.sunset) <= Date.parse(deprecation)
      )
        throw new Error('Sunset must be an ISO date after deprecation');
      const headers = lifecycleHeaders({
        ...policy.hypermedia,
        deprecation,
        sunset: decision.sunset,
      });
      for (const response of Object.values(shell.responses ?? {}))
        if (response && !('$ref' in response)) {
          response.headers ??= {};
          for (const [name, value] of Object.entries(headers))
            response.headers[name] = {
              schema: { type: 'string', const: value },
            };
        }
      shell.deprecated = true;
    }
    retainComponents(previous, result, shell);
    (result.paths[path] ??= {})[method] = shell;
  }
  return result;
}
