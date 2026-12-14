import {
  compactCanonicalJson,
  digestBytes,
  decodeUriJsonPointerSegment,
  type DeliveryProjectionPolicy,
} from '@evidence/schema';
import { lifecycleHeaders } from '../hypermedia/discovery.js';
import { mapUnitReferences } from '../openapi/splitContract.js';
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
  const retain = (ref: string): string => {
    const [, , kind, name] = ref.split('/');
    if ((kind === 'schemas' || kind === 'examples') && name) {
      const key = decodeUriJsonPointerSegment(name);
      const source = previous.components[kind]?.[key];
      if (source && !Object.hasOwn(next.components[kind], key)) {
        Object.assign(next.components[kind], { [key]: source });
        mapUnitReferences(`components/${kind}/unit.json`, source, retain);
      }
    }
    return ref;
  };
  mapUnitReferences('paths/operation.json', operation, retain);
}

/** Only used at the release boundary. Draft projection always follows the current stories. */
export function protectStoryRemovals(
  previous: DeliveryContract,
  next: DeliveryContract,
  policy: DeliveryProjectionPolicy,
  decision?: RemovalDecision,
): DeliveryContract {
  const removed = Object.entries(previous.paths ?? {}).flatMap(([path, item]) =>
    (['get', 'post', 'put', 'patch', 'delete'] as const).flatMap((method) => {
      const operation = item[method];
      return operation && !next.paths[path]?.[method]
        ? [{ path, method, operation }]
        : [];
    }),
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
