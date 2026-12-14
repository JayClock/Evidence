import { summaryOf } from '../../projection/summary.js';
import fresh from 'fresh';
import { TrieRouter } from 'hono/router/trie-router';
import {
  buildRouteAddresses,
  prepareAggregateRuntime,
  type FactInstance,
  type DispatchCommand,
  type CapabilityRef,
  type FulfillmentRuntime,
  type RouteAddress,
} from '@evidence/fulfillment';
import {
  DEFAULT_WORKSPACE_CONFIG,
  escapeJsonPointerSegment,
  isTimestampText,
  digestBytes,
  prettyCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import { allowedCallerRoleRefs } from '../../projection/addressing.js';
import {
  findCanonicalDetailRoute,
  isProposalContractRead,
} from '../../projection/routeHelpers.js';
import {
  apiRootRoute,
  SHARED_REQUEST_IDS,
  type DeliveryRoute,
} from '../../projection/routes.js';
import {
  HAL_MEDIA_TYPE,
  halSelf,
  renderHypermedia,
  type HypermediaGraph,
  type HypermediaPolicy,
} from '../format.js';
import { collectionLinks, lifecycleHeaders, rootLinks } from '../discovery.js';
import { bindRuntimeHypermedia, boundPath } from './render.js';
import { problemBody, PROBLEM_MEDIA_TYPE } from '../problem.js';
import { requestSchema } from '../../openapi/contractSchemas.js';

export interface DispatchHttpRequest {
  method: string;
  path: string;
  headers?: Readonly<Record<string, string | undefined>>;
  body?: unknown;
  /** Transport-level request schema rejection, applied after authorization. */
  inputError?: 'input.invalid' | 'input.forbiddenField';
  asOf?: string;
  injectedCapabilityResults?: DispatchCommand['injectedCapabilityResults'];
  injectedInstanceId?: string;
  /** Trusted causal captures from the transport adapter, including cross-context dependencies. */
  parentInstanceIds?: readonly string[];
}
export interface DispatchHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

const addressSegments = (
  route: Pick<RouteAddress, 'path' | 'parameterEntityRefs'>,
) =>
  route.path
    .split('/')
    .map((segment) =>
      segment.startsWith('{')
        ? '\0' + route.parameterEntityRefs[segment.slice(1, -1)]
        : segment,
    );

function acceptsHal(accept?: string) {
  if (!accept) return true;
  const ranges = accept
    .toLowerCase()
    .split(',')
    .map((range) => range.trim().split(/\s*;\s*/));
  for (const media of [HAL_MEDIA_TYPE, 'application/*', '*/*']) {
    const found = ranges.find(([type]) => type === media);
    if (found)
      return (
        Number(found.find((part) => part.startsWith('q='))?.slice(2) ?? 1) > 0
      );
  }
  return false;
}

type AggregateRuntime = ReturnType<ReturnType<typeof prepareAggregateRuntime>>;

interface DispatcherDefinition {
  document: DomainModelDocument;
  routes: readonly DeliveryRoute[];
  hypermedia: HypermediaGraph;
  policy?: HypermediaPolicy;
}

export function createHttpDispatcher({
  runtime,
  aggregates,
  ...definition
}: DispatcherDefinition & {
  runtime: FulfillmentRuntime;
  aggregates?: AggregateRuntime;
}) {
  return prepareHttpDispatcher(definition)(runtime, aggregates);
}

/** The route table is shared. Every bound dispatcher owns its aggregate runtime. */
export function prepareHttpDispatcher({
  document,
  routes,
  hypermedia,
  policy = routes[0]?.hypermedia ??
    DEFAULT_WORKSPACE_CONFIG.delivery.hypermedia,
}: DispatcherDefinition) {
  const domainContexts = new Set(
    document.entities
      .filter(
        (entity) => entity.category === 'context' && entity.kind === 'domain',
      )
      .map(({ id }) => id),
  );
  // The model retains causal entrances even when a deployment overrides their URLs.
  const addresses = buildRouteAddresses(document);
  const segmentsById = new Map(
    addresses.map((r) => [r.id, addressSegments(r)]),
  );
  const singletons = addresses
    .filter(
      (r) =>
        r.shape === 'singleton' &&
        (r.method === 'POST' || domainContexts.has(r.contextRef)),
    )
    .map((parent) => ({ parent, prefix: segmentsById.get(parent.id)! }))
    .sort((a, b) => a.prefix.length - b.prefix.length);
  // Use Hono's router without a second HTTP server. Keep the reference
  // adapter synchronous so validation and command execution retain their order.
  const router = new TrieRouter<{
    route: DeliveryRoute;
    parameterNames: readonly string[];
  }>();
  const patterns = routes
    .map((route) => {
      const segments = route.path.split('/');
      const parameterNames: string[] = [];
      const pattern = segments
        .map((segment) => {
          if (!segment.startsWith('{')) return segment;
          const name = segment.slice(1, -1);
          parameterNames.push(name);
          return `:${name}`;
        })
        .join('/');
      return { route, parameterNames, pattern, segments };
    })
    .sort((a, b) => {
      // At the first differing segment shape, a literal takes precedence.
      for (let i = 0; i < Math.min(a.segments.length, b.segments.length); ++i) {
        const difference =
          Number(a.segments[i]!.startsWith('{')) -
          Number(b.segments[i]!.startsWith('{'));
        if (difference) return difference;
      }
      return a.segments.length - b.segments.length;
    });
  for (const { route, parameterNames, pattern } of patterns)
    router.add(route.method, pattern, { route, parameterNames });
  const schemas = new Map<DeliveryRoute, ReturnType<typeof requestSchema>>();
  let createAggregates: ReturnType<typeof prepareAggregateRuntime> | undefined;
  return (
    runtime: FulfillmentRuntime,
    aggregates = (createAggregates ??= prepareAggregateRuntime(document))(),
  ) =>
    bindHttpDispatcher({
      routes,
      hypermedia,
      policy,
      runtime,
      aggregates,
      router,
      domainContexts,
      segmentsById,
      singletons,
      schemas,
    });
}

function bindHttpDispatcher({
  routes,
  hypermedia,
  policy,
  runtime,
  aggregates,
  router,
  domainContexts,
  segmentsById,
  singletons,
  schemas,
}: {
  routes: readonly DeliveryRoute[];
  hypermedia: HypermediaGraph;
  policy: HypermediaPolicy;
  runtime: FulfillmentRuntime;
  aggregates: AggregateRuntime;
  router: TrieRouter<{
    route: DeliveryRoute;
    parameterNames: readonly string[];
  }>;
  domainContexts: ReadonlySet<string>;
  segmentsById: ReadonlyMap<string, string[]>;
  singletons: readonly { parent: RouteAddress; prefix: string[] }[];
  schemas: Map<DeliveryRoute, ReturnType<typeof requestSchema>>;
}) {
  const targets = new Map(routes.map((route) => [route.id, route]));
  function domainLinks(
    route: DeliveryRoute,
    self: string,
    role: string | undefined,
    actor: string,
    address: string[],
    etag: string,
  ) {
    const links: Record<string, unknown> = { ...halSelf(self, policy) };
    for (const action of hypermedia.affordances) {
      if (action.sourceRouteId !== route.id) continue;
      const target = targets.get(action.targetRouteId);
      if (
        !target?.domainWrite ||
        !role ||
        !allowedCallerRoleRefs(target).includes(role)
      )
        continue;
      const operation =
        target.method === 'POST'
          ? 'create'
          : target.method === 'PUT'
            ? 'replace'
            : target.method === 'PATCH'
              ? 'update'
              : 'delete';
      const check = aggregates.preview({
        operation,
        entityRef: target.entityRef,
        actingRoleRef: role,
        actor,
        address,
        ifMatch: etag,
      });
      if (
        !check.ok &&
        (check.status === 403 ||
          check.status === 404 ||
          check.code === 'state.conflict')
      )
        continue;
      const href =
        operation === 'create'
          ? self + target.path.slice(route.itemPath.length)
          : self;
      links[action.rel] = { href, title: action.title };
    }
    return links;
  }
  const schema = (route: DeliveryRoute) => {
    let validator = schemas.get(route);
    if (!validator) schemas.set(route, (validator = requestSchema(route)));
    return validator;
  };
  const fail = (
    status: number,
    code: string,
    message?: string,
    failedRuleRef?: string,
    capabilityRef?: CapabilityRef,
    errors?: { pointer: string; code: string; detail: string }[],
  ): DispatchHttpResponse => ({
    status,
    headers: { 'content-type': PROBLEM_MEDIA_TYPE },
    body: problemBody(status, code, '', {
      detail: message,
      capabilityRef,
      failedRuleRef,
      errors,
    }),
  });
  function dispatch(
    request: DispatchHttpRequest,
    requestHeaders: NonNullable<DispatchHttpRequest['headers']>,
    match: ReturnType<typeof router.match>[0][number] | undefined,
    root: boolean,
  ): DispatchHttpResponse {
    const role = requestHeaders['x-evidence-role'];
    if (!acceptsHal(requestHeaders.accept))
      return fail(406, 'request.notAcceptable');
    if (root)
      return {
        status: 200,
        headers: {
          'content-type': HAL_MEDIA_TYPE,
          'cache-control': 'private, no-store',
        },
        body: { _links: rootLinks(routes, policy, role) },
      };
    if (!match) return fail(405, 'route.methodNotAllowed');
    const [{ route, parameterNames }, parameters] = match;
    const domainAddress = (parentOnly: boolean) =>
      aggregates.resolveAddress(
        route.entityRef,
        new Map(
          parameterNames.map((name) => [
            route.parameterEntityRefs[name]!,
            decodeURIComponent(String(parameters[name])),
          ]),
        ),
        parentOnly,
      );
    const allowed = allowedCallerRoleRefs(route);
    const publicRead =
      !role &&
      domainContexts.has(route.contextRef) &&
      route.method === 'GET' &&
      route.requiresAuth === false;
    if (!publicRead && allowed.length && (!role || !allowed.includes(role)))
      return fail(403, 'role.forbidden');
    if (
      route.domainWrite ||
      (domainContexts.has(route.contextRef) &&
        route.method === 'GET' &&
        route.responseShape === 'item')
    ) {
      const operation =
        route.method === 'GET'
          ? 'read'
          : route.method === 'POST'
            ? 'create'
            : route.method === 'PUT'
              ? 'replace'
              : route.method === 'PATCH'
                ? 'update'
                : 'delete';
      let address: string[];
      try {
        address = domainAddress(operation === 'create');
      } catch {
        return fail(422, 'input.invalid');
      }
      if (request.inputError) return fail(422, request.inputError);
      if (
        route.domainWrite &&
        route.method !== 'DELETE' &&
        !schema(route).safeParse(request.body).success
      ) {
        const extra = Object.keys(request.body ?? {}).find(
          (key) => !route.fields.some((field) => field.name === key),
        );
        return fail(422, extra ? 'input.forbiddenField' : 'input.invalid');
      }
      const result = aggregates.execute({
        operation,
        entityRef: route.entityRef,
        address,
        actingRoleRef: role ?? '',
        actor: requestHeaders['x-evidence-actor'] ?? '',
        ifMatch: requestHeaders['if-match'],
        values: (request.body ?? {}) as Record<string, unknown>,
      });
      if (result.ok) {
        const path = request.path.split('?')[0]!;
        const self =
          result.status === 201 && route.shape === 'collection'
            ? `${path}/${encodeURIComponent(result.id)}`
            : path;
        const headers: Record<string, string> = {
          etag: result.etag,
          'cache-control': route.cacheContract?.cacheControl ?? 'no-store',
        };
        if (route.cacheContract?.vary.length)
          headers.vary = route.cacheContract.vary.join(', ');
        if (operation === 'read') {
          if (
            requestHeaders['if-match'] &&
            !['*', result.etag].includes(requestHeaders['if-match'])
          )
            return fail(412, 'request.preconditionFailed');
          if (fresh(requestHeaders, { etag: result.etag }))
            return { status: 304, headers, body: {} };
        }
        if (result.status === 204) return { status: 204, headers, body: {} };
        headers['content-type'] = HAL_MEDIA_TYPE;
        if (result.status === 201) headers.Location = self;
        return {
          status: result.status,
          headers,
          body: {
            ...result.values,
            _links: domainLinks(
              route,
              self,
              role,
              requestHeaders['x-evidence-actor'] ?? '',
              operation === 'create' ? [...address, result.id] : address,
              result.etag,
            ),
          },
        };
      }
      if (route.domainWrite || result.status !== 404)
        return fail(
          result.status,
          result.code,
          undefined,
          result.failedRuleRef,
        );
      // A business-only run reads the immutable fixture store below.
    }
    if (route.method === 'POST') {
      const parsed = schema(route).safeParse(
        request.body === undefined ? {} : request.body,
      );
      const errors = parsed.error?.issues.flatMap((issue) => {
        const extra = issue.code === 'unrecognized_keys';
        const paths = extra
          ? issue.keys.map((name) => [...issue.path, name])
          : [issue.path];
        return paths.map((path) => ({
          pointer: path
            .map((part) => `/${escapeJsonPointerSegment(String(part))}`)
            .join(''),
          code: extra ? 'input.forbiddenField' : 'input.invalid',
          detail: issue.message,
        }));
      });
      if (errors || request.inputError) {
        const code = errors?.some(
          (item) => item.code === 'input.forbiddenField',
        )
          ? 'input.forbiddenField'
          : (request.inputError ?? 'input.invalid');
        return fail(
          422,
          code,
          errors?.[0]?.detail,
          undefined,
          undefined,
          errors,
        );
      }
    }
    const asOf = request.asOf ?? runtime.clock();
    if (!isTimestampText(asOf))
      return fail(422, 'input.invalid', 'Invalid business clock');
    if (!domainContexts.has(route.contextRef)) runtime.advanceClock(asOf);
    let live: ReturnType<typeof aggregates.list>;
    if (
      domainContexts.has(route.contextRef) &&
      route.method === 'GET' &&
      route.responseShape === 'collection'
    ) {
      try {
        live = aggregates.list(route.entityRef, domainAddress(true));
      } catch {
        return fail(422, 'input.invalid');
      }
    }
    const parents: FactInstance[] = [];
    const ancestryById = new Map<string, Set<string>>();
    const ancestorsOf = (id: string) => {
      let ancestry = ancestryById.get(id);
      if (!ancestry)
        ancestryById.set(
          id,
          (ancestry = new Set(
            runtime.ancestors(id).map((fact) => fact.instanceId),
          )),
        );
      return ancestry;
    };
    for (const name of live ? [] : parameterNames) {
      const capture = parameters[name];
      if (typeof capture !== 'string') return fail(422, 'input.invalid');
      let id: string;
      try {
        id = decodeURIComponent(capture);
      } catch {
        return fail(422, 'input.invalid');
      }
      const f = runtime.get(id);
      if (!f || f.entityRef !== route.parameterEntityRefs[name])
        return fail(404, 'resource.missing');
      if (parents.some((p) => !ancestorsOf(id).has(p.instanceId)))
        return fail(404, 'resource.missing');
      parents.push(f);
    }
    const within = (f: FactInstance) =>
      parents.every(
        (p) =>
          p.instanceId === f.instanceId ||
          ancestorsOf(f.instanceId).has(p.instanceId),
      );
    const instancesNear = (entityRef: string) => {
      const parent = parents.at(-1);
      if (!parent || !runtime.descendants) return runtime.instances(entityRef);
      const descendants = runtime.descendants(parent.instanceId, entityRef);
      return parent.entityRef === entityRef
        ? [parent, ...descendants]
        : descendants;
    };
    const withinType = (entityRef: string) => (fact: FactInstance) =>
      fact.entityRef === entityRef && within(fact);
    const address = segmentsById.get(route.id) ?? addressSegments(route);
    for (const { parent, prefix } of live ? [] : singletons) {
      if (
        prefix.length >= address.length ||
        !prefix.every((segment, i) => segment === address[i])
      )
        continue;
      if (parents.some((f) => f.entityRef === parent.entityRef)) continue;
      const matches = instancesNear(parent.entityRef).filter(
        withinType(parent.entityRef),
      );
      if (matches.length !== 1) return fail(404, 'resource.missing');
      parents.push(matches[0]!);
    }
    const headers: Record<string, string> = {
      'content-type': HAL_MEDIA_TYPE,
    };
    const representation = (f: FactInstance, r: DeliveryRoute) => {
      const bound = bindRuntimeHypermedia(
        hypermedia,
        runtime,
        f.instanceId,
        role,
        asOf,
        { route: r, routes },
      );
      return {
        ...f.values,
        ...(f.requestState && { requestState: f.requestState }),
        ...renderHypermedia(bound, r.id, {
          policy: r.hypermedia,
          selfHref: bound.selfHref,
          includeConditionalActions: true,
        }),
      };
    };
    if (route.method === 'GET') {
      const contractIndex = isProposalContractRead(route);
      const detail = findCanonicalDetailRoute(routes, route.entityRef);
      const indexEntry = (fact: FactInstance) => ({
        id: fact.instanceId,
        _links: halSelf(
          boundPath(detail?.path ?? route.itemPath, detail ?? route, [fact])!,
          policy,
        ),
      });
      const read = (body: Record<string, unknown>): DispatchHttpResponse => {
        const cache = route.cacheContract;
        if (cache) {
          headers['cache-control'] = cache.cacheControl;
          if (cache.vary.length) headers.vary = cache.vary.join(', ');
          if (cache.supportsEtag) {
            // Hash the selected representation after authorization and resource lookup.
            const digest = digestBytes(prettyCanonicalJson(body));
            headers.etag = `W/"${digest}"`;
            if (
              requestHeaders['if-match'] &&
              requestHeaders['if-match'].trim() !== '*'
            )
              return fail(412, 'request.preconditionFailed');
            if (fresh(requestHeaders, { etag: headers.etag })) {
              delete headers['content-type'];
              return { status: 304, headers, body: {} };
            }
          }
        }
        return { status: 200, headers, body };
      };
      const creationRouteId = route.breachBranch
        ? `route.branch-${route.breachBranch.relationshipRef}.${route.entityRef}`
        : contractIndex
          ? route.id.replace(/^route\.(?:read|list)-from-/, 'route.sign-from-')
          : undefined;
      const identity =
        route.responseShape === 'item' &&
        parents.find((p) => p.entityRef === route.entityRef);
      const matches = (
        live && parameterNames.length
          ? []
          : identity
            ? [identity]
            : instancesNear(route.entityRef)
      ).filter(
        (f) =>
          f.entityRef === route.entityRef &&
          within(f) &&
          (!creationRouteId ||
            !('creationRouteId' in f) ||
            f.creationRouteId === creationRouteId) &&
          (route.responseShape === 'collection' ||
            !parents.some(
              (p) =>
                p.entityRef === route.entityRef &&
                p.instanceId !== f.instanceId,
            )),
      );
      if (route.responseShape === 'collection') {
        const pagination = route.pagination;
        const items = [
          ...matches.map((fact) => ({
            instanceId: fact.instanceId,
            render: () =>
              contractIndex
                ? indexEntry(fact)
                : summaryOf(route, {
                    id: fact.instanceId,
                    ...representation(fact, detail ?? route),
                  }),
          })),
          ...(live ?? []).map(({ instanceId, values }) => ({
            instanceId,
            render: () =>
              summaryOf(route, {
                ...values,
                _links: halSelf(
                  `${request.path.split('?')[0]}/${encodeURIComponent(instanceId)}`,
                  policy,
                ),
              }),
          })),
        ];
        const sorted = items.toSorted((a, b) =>
          a.instanceId < b.instanceId
            ? -1
            : a.instanceId === b.instanceId
              ? 0
              : 1,
        );
        const embed = (
          facts: typeof items,
          page: {
            total?: number;
            offset?: number;
            limit?: number;
            nextCursor?: string | null;
          },
          cursorLimit?: number,
        ) =>
          read({
            _links: collectionLinks(route, request.path, {
              ...page,
              ...(cursorLimit && { limit: cursorLimit }),
            }),
            ...page,
            _embedded: {
              [route.collectionRel!]: facts.map((fact) => fact.render()),
            },
          });
        if (!pagination || pagination.style === 'none')
          return embed(items, { total: items.length });
        const query = new URLSearchParams(request.path.split('?')[1]);
        const integer = (name: string, fallback: number) => {
          const raw = query.get(name);
          return raw === null
            ? fallback
            : /^\d+$/.test(raw) && query.getAll(name).length === 1
              ? Number(raw)
              : NaN;
        };
        const limit = integer('limit', pagination.defaultPageSize);
        if (
          !Number.isInteger(limit) ||
          limit < 1 ||
          limit > pagination.maxPageSize
        )
          return fail(400, 'request.malformed');
        if (pagination.style === 'offset') {
          const offset = integer('offset', 0);
          if (!Number.isSafeInteger(offset))
            return fail(400, 'request.malformed');
          return embed(sorted.slice(offset, offset + limit), {
            total: items.length,
            limit,
            offset,
          });
        }
        const cursor = query.get('cursor');
        const token = (id: string) => Buffer.from(id).toString('base64url');
        const after =
          cursor === null
            ? -1
            : sorted.findIndex(
                ({ instanceId }) => token(instanceId) === cursor,
              );
        if (
          cursor !== null &&
          (after < 0 || query.getAll('cursor').length !== 1)
        )
          return fail(400, 'request.malformed');
        const page = sorted.slice(after + 1, after + 1 + limit);
        const nextCursor =
          after + 1 + limit < sorted.length
            ? token(page.at(-1)!.instanceId)
            : null;
        return embed(page, { nextCursor }, limit);
      }
      if (matches.length !== 1) return fail(404, 'resource.missing');
      const fact = matches[0]!;
      return read(
        contractIndex ? indexEntry(fact) : representation(fact, route),
      );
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
      const candidates = instancesNear(implicit).filter(withinType(implicit));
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
      if (
        !route.outputFields.some(
          (field) =>
            field.name === SHARED_REQUEST_IDS && field.reason === 'caller',
        )
      )
        delete inputs[SHARED_REQUEST_IDS];
    }
    const slot = route.uniquenessScope;
    if (slot && instancesNear(slot.entityRef).some(withinType(slot.entityRef)))
      return fail(slot.conflictStatus, slot.conflictCode);
    const ancestry = new Map<string, FactInstance>();
    for (const id of ids) {
      const f = runtime.get(id);
      if (!f) return fail(422, 'input.invalid', 'Missing causal parent.');
      for (const ancestor of [...runtime.ancestors(id), f])
        ancestry.set(ancestor.instanceId, ancestor);
    }
    const scope = [...ancestry.values()].filter(
      (f) => f.entityRef !== route.entityRef,
    );
    // Validate the canonical resource address before committing the command.
    const parentPath = route.itemPath.replace(
      /\{([^{}]+)\}/gu,
      (part, name: string) =>
        route.parameterEntityRefs[name] === route.entityRef ? '_' : part,
    );
    if (!boundPath(parentPath, route, scope))
      return fail(
        422,
        'input.invalid',
        'Cannot resolve the canonical resource parents.',
      );
    const result = runtime.dispatch({
      entityRef: route.entityRef,
      routeId: route.id,
      actingRoleRef: role,
      callerInputs: inputs,
      parentInstanceIds: [...ids],
      asOf,
      injectedCapabilityResults: request.injectedCapabilityResults,
      injectedInstanceId: request.injectedInstanceId,
    });
    if (!result.ok)
      return fail(
        result.status,
        result.code,
        result.message,
        result.failedRuleRef,
        result.capabilityRef,
      );
    const { instance } = result;
    headers.Location = boundPath(route.itemPath, route, [instance, ...scope])!;
    return {
      status: result.status,
      headers,
      body: representation(instance, route),
    };
  }
  function handle(request: DispatchHttpRequest): DispatchHttpResponse {
    const method = request.method.toUpperCase();
    const path = request.path.split('?')[0]!;
    const root = policy.exposeApiRoot && path === apiRootRoute.path;
    const match = (verb: string) =>
      path.startsWith('/') ? router.match(verb, path)[0][0] : undefined;
    const get = match('GET');
    const writes = new Map(
      ['POST', 'PATCH', 'PUT', 'DELETE'].flatMap((verb) => {
        const found = match(verb);
        return found ? [[verb, found] as const] : [];
      }),
    );
    const methods = [
      ...(get || root ? ['GET', 'HEAD'] : []),
      ...writes.keys(),
      'OPTIONS',
    ];
    const headers = Object.fromEntries(
      Object.entries(request.headers ?? {}).map(([name, value]) => [
        name.toLowerCase(),
        value,
      ]),
    );
    const response: DispatchHttpResponse =
      methods.length === 1
        ? fail(404, 'route.missing')
        : !methods.includes(method)
          ? fail(405, 'route.methodNotAllowed')
          : method === 'OPTIONS'
            ? { status: 204, headers: {}, body: {} }
            : dispatch(request, headers, writes.get(method) ?? get, root);
    if (response.status >= 400) response.body.instance = path;
    if (methods.length > 1) {
      response.headers.allow = methods.join(', ');
      Object.assign(response.headers, lifecycleHeaders(policy));
      if (response.status !== 204) response.headers.vary ??= 'Accept';
    }
    if (
      response.status === 304 ||
      response.status === 204 ||
      method === 'HEAD'
    ) {
      response.body = {};
      if (methods.length > 1)
        response.headers.link =
          '</openapi.json>; rel="service-desc"; type="application/json"' +
          (policy.exposeApiRoot && !root ? ', </>; rel="start"' : '');
    }
    return response;
  }
  return { handle };
}
