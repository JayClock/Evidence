import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { httpSurface, sendProblem, serviceLink } from './hal-http.mjs';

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
export function fixture(
  workspace,
  { post, lookup, extra, reset, records, contexts, children },
) {
  const surface = httpSurface(resolve(root, workspace), contexts);
  function forRole(data, role) {
    const links = Object.fromEntries(
      Object.entries(data._links).filter(([rel, value]) => {
        if (!/^ev:(request|confirm|propose|open|sign)-/.test(rel)) return true;
        return surface.routeFor('POST', value.href)?.roles.includes(role);
      }),
    );
    return { ...data, _links: surface.decorate(links) };
  }
  return createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, `http://${loopback}`);
      if (pathname === '/__reset' && req.method === 'POST') {
        reset?.();
        return send(res, 200, { ok: true });
      }
      if (extra && (await extra(req, res, pathname, send))) return;
      if (!surface.prepare(req, res)) return;
      const method = req.method === 'HEAD' ? 'get' : req.method.toLowerCase();
      const {
        contract: operation,
        roles,
        match,
      } = surface.routeFor(method, pathname);
      const args = pathname.match(match).slice(1).map(decodeURIComponent);
      const now = addHours(
        req.headers['x-evidence-asof'] ?? new Date().toISOString(),
        0,
      );
      const role = req.headers['x-evidence-role'];
      if (!role || !req.headers['x-evidence-actor'])
        throw new Rejected(401, 'auth.unauthenticated');
      if (pathname === '/') return surface.root(res, role);
      const collection = method === 'get' && surface.collectionOf(pathname);
      if (roles?.length && !roles.includes(role))
        throw new Rejected(403, 'role.forbidden');
      if (method === 'get') {
        const data = collection
          ? surface.page(
              req,
              (args.length
                ? children(pathname, args)
                : [...records]
                    .filter(([href]) => href.startsWith(`${pathname}/`))
                    .map(([, item]) => item)
              ).map((item) => forRole(item, role)),
            )
          : lookup(pathname, operation);
        if (!data) throw missing();
        const headers = operation.responses[200].headers;
        const representation = collection ? data : forRole(data, role);
        const etag =
          headers.ETag &&
          `"${createHash('sha256').update(JSON.stringify(representation)).digest('hex')}"`;
        const cache = {
          'Cache-Control': headers['Cache-Control'].schema.const,
          ...(headers.Vary && { Vary: headers.Vary.schema.example }),
          ...(etag && { ETag: etag }),
        };
        if (
          etag &&
          req.headers['if-match'] &&
          !['*', etag].includes(req.headers['if-match'])
        )
          return sendProblem(res, 412, 'request.preconditionFailed');
        if (etag && ['*', etag].includes(req.headers['if-none-match']))
          return res.writeHead(304, { ...cache, Link: serviceLink }).end();
        return send(res, 200, representation, cache, 'application/hal+json');
      }
      if (
        req.headers['content-type']?.split(';')[0].trim().toLowerCase() !==
        'application/json'
      )
        throw new Rejected(400, 'request.malformed');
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
      const forbidden = Object.keys(body).find(
        (key) => !Object.hasOwn(schema.properties, key),
      );
      if (forbidden !== undefined)
        return sendProblem(res, 422, 'input.forbiddenField', {
          field: forbidden,
        });
      const absent = schema.required?.find((key) => body[key] == null);
      if (absent)
        return sendProblem(res, 422, 'input.invalid', { field: absent });
      for (const [key, value] of Object.entries(body)) {
        const property = schema.properties[key];
        if (
          property.type === 'integer' &&
          (!Number.isSafeInteger(value) ||
            value < property.minimum ||
            value > property.maximum)
        )
          return sendProblem(res, 422, 'input.invalid', { field: key });
      }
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
      if (error instanceof Rejected || error.code === 'request.malformed')
        return sendProblem(res, error.status, error.code, {
          detail: error.message,
          capabilityRef: error.capabilityRef,
        });
      console.error(error);
      return sendProblem(res, 500, 'internal.error');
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
