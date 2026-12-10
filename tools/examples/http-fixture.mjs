import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = fileURLToPath(new URL('../..', import.meta.url));
const exec = promisify(execFile);
export const loopback = '127.0.0.1';
export const addHours = (iso, hours) =>
  new Date(Date.parse(iso) + hours * 3_600_000)
    .toISOString()
    .replace('.000Z', 'Z');
export const link = (href) => ({ href });
export const hal = (href, fields, links) => ({
  ...fields,
  _links: {
    self: link(href),
    curies: [
      {
        name: 'ev',
        href: 'https://evidence.local/rels/{rel}',
        templated: true,
      },
    ],
    ...links,
  },
});

export class Rejected extends Error {
  constructor(status, code, message = code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const missing = () => new Rejected(404, 'resource.missing');
export const conflict = () => new Rejected(409, 'state.conflict');
export const invalid = () => new Rejected(422, 'input.invalid');

export function requireWindow(request, now) {
  if (!request) throw missing();
  if (now < request.started_at || now > request.expired_at) throw conflict();
}

const send = (res, status, data, headers = {}, media = 'application/json') =>
  res
    .writeHead(status, { 'Content-Type': media, ...headers })
    .end(JSON.stringify(data));

// Models supply route metadata, not responses. Callers implement state transitions
// and computations independently of the acceptance suite.
export function fixture(workspace, { post, lookup, extra, reset }) {
  const read = (file) =>
    JSON.parse(readFileSync(resolve(root, workspace, file), 'utf8'));
  const release = (file) => read(`.evidence/delivery/release/${file}`);
  const { slices } = read('.evidence/acceptance/index/manifest.json');
  const allowed = new Map(
    slices.flatMap(({ file }) => {
      const { refs, runtime } = read(file);
      return [
        [refs.post.operation, runtime.allowedRoles],
        ...(refs.get ? [[refs.get.operation, runtime.readAllowedRoles]] : []),
      ];
    }),
  );
  const entries = Object.entries(release('openapi.json').paths).map(
    ([pattern, { $ref }]) => ({
      unit: `.evidence/delivery/release/${$ref.slice(2)}`,
      pattern,
      match: new RegExp(`^${pattern.replace(/\{[^}]+\}/g, '([^/]+)')}$`),
      operations: release($ref),
    }),
  );
  function forRole(data, role) {
    const links = Object.fromEntries(
      Object.entries(data._links).filter(([rel, value]) => {
        if (!/^ev:(request|confirm|propose|open|sign)-/.test(rel)) return true;
        const route = entries.find(
          ({ match, operations }) => operations.post && match.test(value.href),
        );
        return route && allowed.get(`${route.unit}#/post`)?.includes(role);
      }),
    );
    return { ...data, _links: links };
  }
  return createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, `http://${loopback}`);
      if (pathname === '/' && req.method === 'HEAD')
        return res.writeHead(204).end();
      if (pathname === '/__reset' && req.method === 'POST') {
        reset?.();
        return send(res, 200, { ok: true });
      }
      if (extra && (await extra(req, res, pathname, send))) return;
      const method = req.method.toLowerCase();
      const route = entries.find(
        ({ match, operations }) => operations[method] && match.test(pathname),
      );
      if (!route) throw missing();
      const operation = route.operations[method];
      const args = pathname.match(route.match).slice(1).map(decodeURIComponent);
      const now = addHours(
        req.headers['x-evidence-asof'] ?? new Date().toISOString(),
        0,
      );
      const role = req.headers['x-evidence-role'];
      if (!role || !req.headers['x-evidence-actor'])
        throw new Rejected(401, 'auth.unauthenticated');
      const roles = allowed.get(`${route.unit}#/${method}`);
      if (roles?.length && !roles.includes(role))
        throw new Rejected(403, 'role.forbidden');
      if (method === 'get') {
        const data = lookup(pathname, operation);
        if (!data) throw missing();
        const headers = operation.responses[200].headers;
        const representation = forRole(data, role);
        const etag =
          headers.ETag &&
          `"${createHash('sha256').update(JSON.stringify(representation)).digest('hex')}"`;
        const cache = {
          'Cache-Control': headers['Cache-Control'].schema.const,
          ...(headers.Vary && { Vary: headers.Vary.schema.example }),
          ...(etag && { ETag: etag }),
        };
        if (etag && req.headers['if-none-match'] === etag)
          return res.writeHead(304, cache).end();
        return send(res, 200, representation, cache, 'application/hal+json');
      }
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 64 * 1024) throw invalid();
        chunks.push(chunk);
      }
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks));
      } catch {
        throw new Rejected(400, 'request.malformed');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body))
        throw invalid();
      const schema = operation.requestBody.content['application/json'].schema;
      if (
        Object.keys(body).some((key) => !Object.hasOwn(schema.properties, key))
      )
        throw new Rejected(422, 'input.forbiddenField');
      if (schema.required?.some((key) => body[key] == null)) throw invalid();
      const data = await post(operation.operationId, {
        args,
        path: pathname,
        body,
        now,
        id: `r${randomUUID()}`,
      });
      return send(
        res,
        201,
        forRole(data, role),
        { Location: data._links.self.href },
        'application/hal+json',
      );
    } catch (error) {
      if (!(error instanceof Rejected)) console.error(error);
      const code = error.code ?? 'internal.error';
      return send(res, error.status ?? 500, {
        error: code,
        code,
        message: error.message,
      });
    }
  });
}

export async function listen(server, port = 0) {
  server.listen(port, loopback);
  await once(server, 'listening');
  return `http://${loopback}:${server.address().port}`;
}

export async function close(server) {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}

export async function acceptance(workspace, target, ...args) {
  let output;
  try {
    output = await exec(
      process.execPath,
      [
        'apps/cli/dist/cli.js',
        'test',
        '--workspace',
        workspace,
        '--target',
        target,
        '--json',
        ...args,
      ],
      { cwd: root, maxBuffer: 12 * 1024 * 1024, timeout: 90_000 },
    );
  } catch (error) {
    throw new Error(
      `${error.message}\n${error.stdout ?? ''}\n${error.stderr ?? ''}`,
    );
  }
  const report = JSON.parse(output.stdout);
  const suite = report.suites[0];
  if (
    !report.passed ||
    !suite.selectedFlowCount ||
    !suite.steps.every(
      (step) => step.passed && !step.skipped && !step.driftIssues?.length,
    )
  )
    throw new Error(output.stdout);
  return suite;
}
