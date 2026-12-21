import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { STATUS_CODES } from 'node:http';
import { join } from 'node:path';

export const halType = 'application/hal+json';
export const serviceLink =
  '</openapi.json>; rel="service-desc"; type="application/json"';

function isOwnedContract(value, kind) {
  return (
    value !== null &&
    typeof value === 'object' &&
    value.kind === kind &&
    Object.keys(value).length === 3 &&
    Object.hasOwn(value, 'source') &&
    Object.hasOwn(value, 'data')
  );
}

export function sendJson(res, status, body, headers = {}) {
  return res
    .writeHead(status, { 'content-type': 'application/json', ...headers })
    .end(JSON.stringify(body));
}

export function sendProblem(
  res,
  status,
  code,
  { detail, field, capabilityRef, failedRuleRef } = {},
) {
  const title = STATUS_CODES[status];
  const problem = {
    type: `https://evidence.local/problems/${code}`,
    title,
    status,
    code,
    detail: detail || title,
    instance: res.req.url.split('?')[0],
    ...(field !== undefined && {
      errors: [
        {
          pointer: `/${field.replaceAll('~', '~0').replaceAll('/', '~1')}`,
          code,
        },
      ],
    }),
    ...(capabilityRef && { capabilityRef }),
    ...(failedRuleRef && { failedRuleRef }),
  };
  sendJson(res, status, problem, {
    'content-type': 'application/problem+json',
  });
}

const verbs = ['get', 'post', 'patch', 'put', 'delete'];
const pointerParts = (pointer) => {
  if (typeof pointer !== 'string' || !pointer.startsWith('#/'))
    throw new Error(`Expected a local OpenAPI reference: ${pointer}`);
  return pointer
    .slice(2)
    .split('/')
    .map((part) => {
      const decoded = decodeURIComponent(part);
      if (/~(?![01])/.test(decoded))
        throw new Error(`Invalid OpenAPI pointer: ${pointer}`);
      return decoded.replaceAll('~1', '/').replaceAll('~0', '~');
    });
};

export function httpSurface(workspace, contexts) {
  const read = (file, digest) => {
    const bytes = readFileSync(join(workspace, '.evidence/delivery', file));
    if (
      digest !== undefined &&
      digest !== `sha256:${createHash('sha256').update(bytes).digest('hex')}`
    )
      throw new Error(`Published asset digest differs: ${file}`);
    return JSON.parse(bytes.toString('utf8'));
  };
  const manifest = read('implementation/manifest.json');
  const { data } = manifest;
  if (
    !isOwnedContract(manifest, 'ImplementationManifest') ||
    Object.hasOwn(data ?? {}, 'sliceVersion') ||
    data?.fileBase !== 'implementation-root' ||
    data?.openApiBase !== 'release-root' ||
    data?.openApi?.file !== 'openapi.json' ||
    !data?.openApi?.byteDigest ||
    data?.shared?.domainResources?.file !== 'domain-resources.json' ||
    !data?.shared?.domainResources?.byteDigest
  )
    throw new Error(
      'Expected current ImplementationManifest with published OpenAPI and domain resources',
    );
  const spec = read(`release/${data.openApi.file}`, data.openApi.byteDigest);
  if (!/^3\.1\.\d+$/.test(spec.openapi))
    throw new Error('Expected a single OpenAPI 3.1 document');
  const resolve = (value, seen = new Set()) => {
    if (!value || !Object.hasOwn(value, '$ref')) return value;
    const { $ref, ...siblings } = value;
    if (seen.has($ref)) throw new Error(`Cyclic OpenAPI reference: ${$ref}`);
    seen.add($ref);
    const target = pointerParts($ref).reduce(
      (node, part) =>
        node && Object.hasOwn(node, part) ? node[part] : undefined,
      spec,
    );
    if (target == null)
      throw new Error(`Unresolved OpenAPI reference: ${$ref}`);
    const resolved = resolve(target, seen);
    return Object.keys(siblings).length
      ? { ...resolved, ...siblings }
      : resolved;
  };
  const resources = read(
    `implementation/${data.shared.domainResources.file}`,
    data.shared.domainResources.byteDigest,
  );
  if (
    !isOwnedContract(resources, 'ImplementationDomainResources') ||
    resources.source?.planDigest !== data.planDigest ||
    ['modelId', 'modelDigest', 'policyDigest'].some(
      (key) => resources.source?.[key] !== manifest.source?.[key],
    ) ||
    !Array.isArray(resources.data?.reads) ||
    !Array.isArray(resources.data.seeds)
  )
    throw new Error('Expected matching current ImplementationDomainResources');

  const routes = Object.entries(spec.paths).map(([path, item]) => ({
    path,
    operations: resolve(item),
    metadata: new Map(),
    match: new RegExp(
      `^${path
        .split(/(\{[^}]+\})/g)
        .map((part, i) =>
          i % 2 ? '([^/]+)' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        )
        .join('')}$`,
    ),
  }));
  const literal = new Map();
  const templates = [];
  for (const route of routes) {
    if (route.path.includes('{')) templates.push(route);
    else literal.set(route.path, route);
  }
  const find = (path) =>
    literal.get(path) ?? templates.find(({ match }) => match.test(path));
  const byPath = new Map(routes.map((route) => [route.path, route]));
  const byRouteId = new Map();
  const operationIds = new Set();
  const contextKinds = new Map(data.contexts.map(({ id, kind }) => [id, kind]));
  function register(address, contextRef, sliceKey) {
    const { method, path, pointer, routeId, operationId } = address;
    const verb = method.toLowerCase();
    const route = byPath.get(path);
    const parts = pointerParts(pointer);
    const contract = resolve(route?.operations[verb]);
    if (
      parts.length !== 3 ||
      parts[0] !== 'paths' ||
      parts[1] !== path ||
      parts[2] !== verb ||
      contract?.operationId !== operationId ||
      byRouteId.has(routeId) ||
      operationIds.has(operationId) ||
      route.metadata.has(verb)
    )
      throw new Error(
        `Invalid OpenAPI operation binding: ${routeId} ${method} ${path}`,
      );
    const metadata = {
      ...address,
      contract,
      contextRef,
      sliceKey,
      roles: address.allowedRoles,
      match: route.match,
    };
    route.metadata.set(verb, metadata);
    byRouteId.set(routeId, metadata);
    operationIds.add(operationId);
  }
  for (const { contextRef, operations, sliceKey } of data.slices) {
    if (!contextKinds.has(contextRef))
      throw new Error(`Unknown context for ${sliceKey}: ${contextRef}`);
    for (const operation of operations) {
      if (!Array.isArray(operation.allowedRoles))
        throw new Error(`Missing role policy for ${operation.routeId}`);
      register(operation, contextRef, sliceKey);
    }
  }
  for (const excluded of data.excludedOperations) {
    if (excluded.method !== 'GET' || excluded.path !== '/')
      throw new Error(`Unexpected excluded operation: ${excluded.routeId}`);
    register({ ...excluded, allowedRoles: [] }, undefined, undefined);
  }
  for (const route of routes)
    for (const verb of verbs)
      if (route.operations[verb] && !route.metadata.has(verb))
        throw new Error(
          `Missing implementation operation: ${verb.toUpperCase()} ${route.path}`,
        );
  const domainReads = new Set();
  for (const {
    routeId,
    operationId,
    pointer,
    sliceKey,
    allowedRoles,
  } of resources.data.reads) {
    const operation = byRouteId.get(routeId);
    if (
      operation?.method !== 'GET' ||
      operation.operationId !== operationId ||
      operation.pointer !== pointer ||
      operation.sliceKey !== sliceKey ||
      !Array.isArray(allowedRoles) ||
      domainReads.has(routeId)
    )
      throw new Error(`Invalid domain read binding: ${routeId}`);
    domainReads.add(routeId);
    operation.roles = allowedRoles;
  }
  const collections = new Map();
  for (const operation of byRouteId.values()) {
    if (
      operation.canonicalReadRouteId ||
      (operation.method === 'POST' && operation.contract.responses[201])
    ) {
      const canonical = byRouteId.get(operation.canonicalReadRouteId);
      if (
        canonical?.method !== 'GET' ||
        canonical.entityRef !== operation.entityRef
      )
        throw new Error(`Invalid canonical GET for ${operation.routeId}`);
      operation.canonicalRead = canonical;
    }
    if (operation.method !== 'GET') continue;
    if (
      contextKinds.get(operation.contextRef) === 'domain' &&
      !domainReads.has(operation.routeId)
    )
      throw new Error(`Missing domain read policy: ${operation.routeId}`);
    const params =
      operation.contract.parameters?.map((param) => resolve(param)) ?? [];
    const limit = params.find(({ name }) => name === 'limit');
    if (!limit) continue;
    const response = resolve(operation.contract.responses[200]);
    const collection = resolve(response.content[halType].schema);
    const [[rel, array]] = Object.entries(
      collection.properties._embedded.properties,
    );
    collections.set(operation.path, {
      rel,
      fields: Object.keys(resolve(resolve(array).items).properties),
      limits: resolve(limit.schema),
      cursor: params.some(({ name }) => name === 'cursor'),
    });
  }
  const knownOperation = (operation) =>
    operation &&
    (!contexts ||
      operation.path === '/' ||
      contexts.includes(operation.contextRef));
  function routeFor(method, path) {
    const operation = find(path)?.metadata.get(method.toLowerCase());
    return knownOperation(operation) ? operation : undefined;
  }
  const rootResponse = resolve(routeFor('GET', '/')?.contract.responses[200]);
  const entries = resolve(rootResponse?.content[halType].example)?._links;
  const collectionOf = (path) => collections.has(find(path)?.path);
  function locationFor(operation, pathname, instanceId) {
    const canonical = operation.canonicalRead;
    const values = pathname.match(operation.match).slice(1);
    const parameters = new Map(
      [...operation.path.matchAll(/\{([^}]+)\}/g)].map(([, name], index) => [
        name,
        values[index],
      ]),
    );
    const missing = [...canonical.path.matchAll(/\{([^}]+)\}/g)].filter(
      ([, name]) => !parameters.has(name),
    );
    if (missing.length > 1)
      throw new Error(`Unbound canonical GET for ${operation.operationId}`);
    return canonical.path.replace(
      /\{([^}]+)\}/g,
      (_, name) => parameters.get(name) ?? encodeURIComponent(instanceId),
    );
  }
  function prepare(req, res) {
    const path = req.url.split('?')[0];
    const document = path === '/openapi.json' ? spec : undefined;
    const route = document ? undefined : find(path);
    const operations = document
      ? ['get']
      : verbs.filter((verb) => knownOperation(route?.metadata.get(verb)));
    if (!operations.length) {
      sendProblem(res, 404, 'route.missing');
      return false;
    }
    const methods = [
      ...(operations.includes('get') ? ['GET', 'HEAD'] : []),
      ...operations
        .filter((verb) => verb !== 'get')
        .map((verb) => verb.toUpperCase()),
      'OPTIONS',
    ];
    res.setHeader('Allow', methods.join(', '));
    if (!methods.includes(req.method)) {
      sendProblem(res, 405, 'route.methodNotAllowed');
      return false;
    }
    if (req.method === 'OPTIONS' || req.method === 'HEAD')
      res.setHeader('Link', serviceLink);
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return false;
    }
    if (document) {
      sendJson(res, 200, document);
      return false;
    }
    res.setHeader('Vary', 'Accept');
    const accept = (req.headers.accept ?? '*/*')
      .toLowerCase()
      .split(',')
      .map((value) => value.trim().split(/\s*;\s*/));
    const range = [halType, 'application/*', '*/*']
      .map((type) => accept.find(([name]) => name === type))
      .find(Boolean);
    if (
      !range ||
      Number(range.find((part) => part.startsWith('q='))?.slice(2) ?? 1) <= 0
    ) {
      sendProblem(res, 406, 'request.notAcceptable');
      return false;
    }
    return true;
  }
  function root(res, role) {
    const _links = Object.fromEntries(
      Object.entries(entries).filter(([rel, { href }]) => {
        if (!rel.startsWith('ev:')) return true;
        const method = rel === `ev:${href.slice(1)}` ? 'get' : 'post';
        const operation = routeFor(method, href);
        return (
          operation &&
          (!operation.roles.length || operation.roles.includes(role))
        );
      }),
    );
    sendJson(
      res,
      200,
      { _links },
      {
        'content-type': halType,
        'cache-control': 'private, no-store',
      },
    );
  }
  let operationsByRole;
  function domainActions(links, actor, owner, occupied = () => false) {
    if (!actor) return;
    const self = links.self.href;
    const source = find(self);
    if (!source) return;
    operationsByRole ??= new Map(
      read('release/interaction-map.json').roles.map(
        ({ roleRef, operations }) => [roleRef, operations],
      ),
    );
    for (const operation of operationsByRole.get(actor.id) ?? []) {
      const { domainWrite, method, path, halRel, operationId } = operation;
      if (
        !domainWrite ||
        !halRel ||
        (domainWrite.ownerRoleRefs.includes(actor.id) && owner !== actor.owner)
      )
        continue;
      const create = method === 'POST';
      if (
        (create ? path.slice(0, path.lastIndexOf('/')) : path) !== source.path
      )
        continue;
      const href = create ? self + path.slice(source.path.length) : self;
      if (create && occupied(href)) continue;
      const target = routeFor(method, href);
      if (
        target?.operationId === operationId &&
        target.roles.includes(actor.id)
      )
        links[halRel] = { href, title: target.contract.summary };
    }
  }
  function decorate(links) {
    const parent = links.self.href.split('/').slice(0, -1).join('/');
    if (entries) links.start = { href: '/' };
    if (parent && collectionOf(parent)) links.collection = { href: parent };
    for (const [rel, link] of Object.entries(links)) {
      if (
        !/^ev:(open|sign|propose|request|confirm|compensate|escalate)-/.test(
          rel,
        )
      )
        continue;
      const operation = routeFor('POST', link.href)?.contract;
      if (operation) links[rel] = { ...link, title: operation.summary };
    }
    return links;
  }
  function page(req, items) {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    const { rel, fields, limits, cursor } = collections.get(
      find(pathname).path,
    );
    const integer = (name, fallback) => {
      const value = searchParams.get(name);
      return value === null
        ? fallback
        : /^\d+$/.test(value) && searchParams.getAll(name).length === 1
          ? Number(value)
          : NaN;
    };
    const limit = integer('limit', limits.default);
    const total = items.length;
    items.sort((left, right) =>
      left.id < right.id ? -1 : left.id > right.id ? 1 : 0,
    );
    const token = (item) => Buffer.from(item.id).toString('base64url');
    const after = searchParams.get('cursor');
    const offset = cursor
      ? after === null
        ? 0
        : items.findIndex((item) => token(item) === after) + 1
      : integer('offset', 0);
    if (
      !Number.isSafeInteger(offset) ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > limits.maximum ||
      (cursor &&
        after !== null &&
        (!offset || searchParams.getAll('cursor').length !== 1))
    )
      throw Object.assign(new Error('Invalid pagination parameters'), {
        status: 400,
        code: 'request.malformed',
      });
    const style = cursor ? 'cursor' : 'offset';
    const at = (value) => ({
      href: `${pathname}?${value === undefined ? '' : `${style}=${value}&`}limit=${limit}`,
    });
    const _links = {
      self: { href: req.url },
      ...(entries && { start: { href: '/' }, curies: entries.curies }),
      search: { href: `${pathname}{?${style},limit}`, templated: true },
      first: at(cursor ? undefined : 0),
    };
    const selected = items.slice(offset, offset + limit);
    const nextCursor =
      cursor && offset + limit < total ? token(selected.at(-1)) : null;
    if (offset + limit < total) _links.next = at(nextCursor ?? offset + limit);
    if (!cursor) {
      if (offset > 0) _links.prev = at(Math.max(0, offset - limit));
      _links.last = at(Math.max(0, Math.ceil(total / limit) - 1) * limit);
    }
    return {
      _links,
      _embedded: {
        [rel]: selected.map((item) =>
          Object.fromEntries(
            fields
              .filter((name) => Object.hasOwn(item, name))
              .map((name) => [name, item[name]]),
          ),
        ),
      },
      ...(cursor ? { nextCursor } : { offset, limit, total }),
    };
  }
  return {
    prepare,
    root,
    decorate,
    domainActions,
    page,
    collectionOf,
    routeFor,
    locationFor,
    seeds: resources.data.seeds,
  };
}
