import { readFileSync } from 'node:fs';
import { STATUS_CODES } from 'node:http';
import { join } from 'node:path';

export const halType = 'application/hal+json';
export const serviceLink =
  '</openapi.json>; rel="service-desc"; type="application/json"';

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

export function httpSurface(workspace, contexts) {
  const read = (file) =>
    JSON.parse(readFileSync(join(workspace, file), 'utf8'));
  const manifest = read('.evidence/acceptance/index/manifest.json');
  const { releaseDir, openapiEntryFile } = manifest.paths;
  const spec = read(openapiEntryFile);
  const documents = new Map([['/openapi.json', spec]]);
  for (const group of [
    spec.paths,
    spec.components.schemas,
    spec.components.examples,
  ])
    for (const { $ref } of Object.values(group ?? {}))
      if ($ref) documents.set($ref.slice(1), read(join(releaseDir, $ref)));
  const routes = Object.entries(spec.paths).map(([path, { $ref }]) => ({
    path,
    unit: `${releaseDir}/${$ref.slice(2)}`,
    operations: documents.get($ref.slice(1)),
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
  const byUnit = new Map(routes.map((route) => [route.unit, route]));
  const operationRoute = ({ operation }) => byUnit.get(operation.split('#')[0]);
  const local = new Set();
  for (const { file } of manifest.slices) {
    const { refs, runtime } = read(file);
    const write = refs.write ?? refs.post;
    const entrance = operationRoute(write ?? refs.get);
    const detail = refs.get && operationRoute(refs.get);
    if (write)
      entrance[`${write.operation.split('#/')[1]}Roles`] = runtime.allowedRoles;
    if (detail) detail.getRoles = runtime.readAllowedRoles;
    if (!contexts || contexts.includes(runtime.contextRef)) {
      local.add(entrance.path);
      if (detail) local.add(detail.path);
    }
  }
  for (const { refs, allowedRoles } of manifest.domainResources.routes) {
    const route = operationRoute(refs);
    route.getRoles = allowedRoles;
  }
  // Contextual reads and lists have the read policy of their address root.
  for (const route of routes) {
    const prefix = `/${route.path.split('/')[1]}/{`;
    route.getRoles ??=
      routes.find(
        (entry) =>
          entry.path.startsWith(prefix) && entry.path.split('/').length === 3,
      )?.getRoles ?? [];
  }
  function routeFor(method, path) {
    const route = find(path);
    const verb = method.toLowerCase();
    if (!route?.operations[verb]) return undefined;
    return {
      contract: route.operations[verb],
      roles: route[`${verb}Roles`] ?? [],
      match: route.match,
    };
  }
  const entries =
    find('/')?.operations.get.responses[200].content[halType].example._links;
  const collectionOf = (path) =>
    find(path)?.operations.get?.parameters?.some(
      (param) => param.name === 'limit',
    );
  function prepare(req, res) {
    const path = req.url.split('?')[0];
    const document = documents.get(path);
    const matched = find(path);
    const operations = document ? { get: true } : matched?.operations;
    if (
      !operations ||
      (contexts && path !== '/' && !document && !local.has(matched.path))
    ) {
      sendProblem(res, 404, 'route.missing');
      return false;
    }
    const methods = [
      ...(operations.get ? ['GET', 'HEAD'] : []),
      ...['POST', 'PATCH', 'PUT', 'DELETE'].filter(
        (method) => operations[method.toLowerCase()],
      ),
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
        if (contexts && !local.has(href)) return false;
        const method = rel === `ev:${href.slice(1)}` ? 'get' : 'post';
        const allowed = routeFor(method, href)?.roles;
        return !allowed?.length || allowed.includes(role);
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
  const operationsByRole = new Map(
    read(join(releaseDir, 'interaction-map.json')).roles.map((role) => [
      role.roleRef,
      role.operations,
    ]),
  );
  function domainActions(links, actor, owner, occupied = () => false) {
    if (!actor) return;
    const self = links.self.href;
    const source = find(self);
    if (!source) return;
    for (const operation of operationsByRole.get(actor.id) ?? []) {
      const { domainWrite, method, path, halRel } = operation;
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
      const title = routeFor(method, href)?.contract.summary;
      if (title) links[halRel] = { href, title };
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
      const operation = find(link.href)?.operations.post;
      if (operation) links[rel] = { ...link, title: operation.summary };
    }
    return links;
  }
  function page(req, items) {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    const operation = find(pathname).operations.get;
    const params = operation.parameters;
    const schemaOf = (ref) =>
      documents.get(`/components/schemas/${ref.$ref.split('/').at(-1)}`);
    const collection = schemaOf(
      operation.responses[200].content[halType].schema,
    );
    const [[rel, array]] = Object.entries(
      collection.properties._embedded.properties,
    );
    const fields = Object.keys(schemaOf(array.items).properties);
    const limits = params.find(({ name }) => name === 'limit').schema;
    const cursor = params.some(({ name }) => name === 'cursor');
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
      start: { href: '/' },
      curies: entries.curies,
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
  };
}
