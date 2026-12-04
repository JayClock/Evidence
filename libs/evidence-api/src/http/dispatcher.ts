import {
  isTimestampText,
  type FactInstance,
  type FulfillmentRuntime,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import { allowedCallerRoleRefs } from '../delivery/addressing.js';
import { SHARED_REQUEST_IDS, type DeliveryRoute } from '../delivery/routes.js';
import {
  HYPERMEDIA_MEDIA_TYPES,
  halSelf,
  type HypermediaGraph,
  type HypermediaFormat,
} from './hypermedia.js';
import { boundPath, renderRuntimeHypermedia } from './runtimeHypermedia.js';

export interface DispatchHttpRequest {
  method: string;
  path: string;
  headers?: Readonly<Record<string, string | undefined>>;
  body?: unknown;
  asOf?: string;
  injectedServiceValues?: Readonly<Record<string, unknown>>;
  injectedInstanceId?: string;
  /** Trusted causal captures from the transport adapter, including cross-context dependencies. */
  parentInstanceIds?: readonly string[];
}
export interface DispatchHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}
export function createHttpDispatcher({
  routes,
  hypermedia,
  runtime,
  format = 'hal-forms',
}: {
  document: DomainModelDocument;
  routes: readonly DeliveryRoute[];
  hypermedia: HypermediaGraph;
  runtime: FulfillmentRuntime;
  format?: HypermediaFormat;
}) {
  const patterns = routes.map((route) => ({
    route,
    segments: route.path.split('/'),
  }));
  const fail = (
    status: number,
    code: string,
    message?: string,
    failedRuleRef?: string,
  ): DispatchHttpResponse => ({
    status,
    headers: { 'content-type': 'application/json' },
    body: {
      code,
      error: status === 422 ? 'INVALID_INPUT' : code,
      ...(message && { message }),
      ...(failedRuleRef && { failedRuleRef }),
    },
  });
  function handle(request: DispatchHttpRequest): DispatchHttpResponse {
    const segments = request.path.split('?')[0]!.split('/');
    const match = patterns.find(
      ({ route, segments: pattern }) =>
        route.method === request.method.toUpperCase() &&
        pattern.length === segments.length &&
        pattern.every(
          (part, i) =>
            part === segments[i] || (part.startsWith('{') && segments[i]),
        ),
    );
    if (!match) return fail(404, 'route.missing');
    const { route } = match;
    const role = Object.entries(request.headers ?? {}).find(
      ([key]) => key.toLowerCase() === 'x-evidence-role',
    )?.[1];
    const allowed = allowedCallerRoleRefs(route);
    if (allowed.length && (!role || !allowed.includes(role)))
      return fail(403, 'role.forbidden');
    const asOf = request.asOf ?? runtime.clock();
    if (!isTimestampText(asOf))
      return fail(422, 'input.invalid', 'Invalid business clock');
    runtime.advanceClock(asOf);
    const parents: FactInstance[] = [];
    for (const [i, part] of match.segments.entries()) {
      if (!part.startsWith('{')) continue;
      let id: string;
      try {
        id = decodeURIComponent(segments[i]!);
      } catch {
        return fail(422, 'input.invalid');
      }
      const f = runtime.get(id);
      if (!f || f.entityRef !== route.parameterEntityRefs[part.slice(1, -1)])
        return fail(404, 'resource.missing');
      if (
        parents.some(
          (p) =>
            !runtime.ancestors(id).some((a) => a.instanceId === p.instanceId),
        )
      )
        return fail(404, 'resource.missing');
      parents.push(f);
    }
    const within = (f: FactInstance) =>
      parents.every(
        (p) =>
          p.instanceId === f.instanceId ||
          runtime
            .ancestors(f.instanceId)
            .some((a) => a.instanceId === p.instanceId),
      );
    const headers: Record<string, string> = {
      'content-type': HYPERMEDIA_MEDIA_TYPES[format],
    };
    const representation = (f: FactInstance, r: DeliveryRoute) => ({
      ...f.values,
      ...(f.requestState && { requestState: f.requestState }),
      ...renderRuntimeHypermedia(
        hypermedia,
        runtime,
        f.instanceId,
        role,
        asOf,
        { route: r, routes, format },
      ),
    });
    if (route.method === 'GET') {
      const matches = runtime
        .instances()
        .filter((f) => f.entityRef === route.entityRef && within(f));
      if (route.responseShape === 'collection') {
        const detail = routes.find(
          (r) =>
            r.entityRef === route.entityRef &&
            r.path === r.itemPath &&
            r.responseShape === 'item',
        );
        const items = matches.map((f) => representation(f, detail ?? route));
        return {
          status: 200,
          headers,
          body: {
            _links: halSelf(request.path),
            total: items.length,
            _embedded: { [route.collectionRel!]: items },
          },
        };
      }
      if (matches.length !== 1) return fail(404, 'resource.missing');
      return { status: 200, headers, body: representation(matches[0]!, route) };
    }
    const body = request.body === undefined ? {} : request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body))
      return fail(422, 'input.invalid');
    const inputs = { ...body } as Record<string, unknown>;
    const ids = new Set([
      ...parents.map((f) => f.instanceId),
      ...(request.parentInstanceIds ?? []),
    ]);
    // A singleton request's identifier need not appear in its confirmation URI.
    const implicit =
      route.breachBranch?.breachedRequestRef ??
      (route.purpose === 'confirm' ? route.requestRef : undefined);
    if (
      implicit &&
      ![...ids].some((id) => runtime.get(id)?.entityRef === implicit)
    ) {
      const candidates = runtime
        .instances()
        .filter((f) => f.entityRef === implicit && within(f));
      if (candidates.length !== 1) return fail(404, 'resource.missing');
      ids.add(candidates[0]!.instanceId);
    }
    if (route.requestRefs) {
      const shared = inputs[SHARED_REQUEST_IDS];
      if (
        !Array.isArray(shared) ||
        !shared.length ||
        new Set(shared).size !== shared.length
      )
        return fail(422, 'input.invalid');
      for (const id of shared) {
        const f = typeof id === 'string' && runtime.get(id);
        if (!f || !route.requestRefs.includes(f.entityRef) || !within(f))
          return fail(422, 'input.invalid');
        ids.add(f.instanceId);
      }
      delete inputs[SHARED_REQUEST_IDS];
    }
    if (
      route.shape === 'singleton' &&
      runtime
        .instances()
        .some((f) => f.entityRef === route.entityRef && within(f))
    )
      return fail(409, 'state.conflict');
    const result = runtime.dispatch({
      entityRef: route.entityRef,
      actingRoleRef: role,
      callerInputs: inputs,
      parentInstanceIds: [...ids],
      asOf,
      injectedServiceValues: request.injectedServiceValues,
      injectedInstanceId: request.injectedInstanceId,
    });
    if (!result.ok)
      return fail(
        result.status,
        result.code,
        result.message,
        result.failedRuleRef,
      );
    const { instance } = result;
    headers.Location = boundPath(route.itemPath, route, [
      instance,
      ...runtime.ancestors(instance.instanceId),
    ])!;
    return {
      status: result.status,
      headers,
      body: representation(instance, route),
    };
  }
  return { handle };
}
