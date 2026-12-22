import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { readRegularFile } from '@evidence/model-io';
import { createReplay, type ReplayScenarios } from './developmentReplayCore.js';

interface MockOptions {
  scenarios: ReplayScenarios;
  flowId: string;
  port: number;
}

export async function startDevelopmentMock({
  scenarios,
  flowId,
  port,
}: MockOptions): Promise<Server> {
  const replay = createReplay(scenarios, flowId);
  const server = createServer(async (request, response) => {
    const { origin } = request.headers;
    if (
      origin &&
      /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/.test(origin)
    ) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader(
        'Access-Control-Expose-Headers',
        'Allow, ETag, Location, X-Evidence-Mock',
      );
      response.setHeader('Vary', 'Origin');
      if (
        request.method === 'OPTIONS' &&
        request.headers['access-control-request-method']
      ) {
        response
          .writeHead(204, {
            'Access-Control-Allow-Methods':
              'GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS',
            'Access-Control-Allow-Headers': '*',
            'X-Evidence-Mock': '1',
          })
          .end();
        return;
      }
    }
    const headers = new Headers();
    for (let i = 0; i < request.rawHeaders.length; i += 2)
      headers.append(request.rawHeaders[i]!, request.rawHeaders[i + 1]!);
    let text = '';
    request.setEncoding('utf8');
    try {
      for await (const chunk of request) text += chunk;
    } catch (error) {
      if (request.destroyed) return;
      response.destroy(error as Error);
      return;
    }
    const result = replay.respond(request.method!, request.url!, headers, text);
    response.writeHead(result.status, result.headers).end(result.body);
  });
  server.listen(port, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

const adapter = String.raw`
interface HandlerOptions {
  scenarios: ReplayScenarios;
  baseUrl: string;
  flowId: string;
  session: string;
}

export function handlersFor({ scenarios, baseUrl, flowId, session }: HandlerOptions) {
  const base = new URL(baseUrl);
  if (!/^https?:$/.test(base.protocol) || base.username || base.password ||
      base.search || base.hash)
    throw new Error('Expected an HTTP API base URL without credentials, query or fragment');
  if (!session) throw new Error('Expected a development session');
  const prefix = base.pathname.replace(/\/$/, '');
  const escaped = (base.origin + prefix).replace(/[.*+?^$()|[\]{}\\]/g, '\\$&');
  const replay = createReplay(scenarios, flowId, session);
  const handler = http.all(new RegExp('^' + escaped + '(?:/|$)'), async ({ request }) => {
    const url = new URL(request.url);
    const path = (url.pathname.slice(prefix.length) || '/') + url.search;
    const result = replay.respond(request.method, path, request.headers, await request.text());
    return new Response(result.body, result);
  });
  return Object.assign([handler], { reset: replay.reset });
}

export function reset(handlers: { reset(session?: string): void }, session?: string) {
  handlers.reset(session);
}
`;

export function renderMswHandlers(): string {
  const core = readRegularFile(
    fileURLToPath(
      new NodeURL('../src/developmentReplayCore.ts', import.meta.url),
    ),
  );
  if (!core?.length)
    throw new Error(
      'Missing developmentReplayCore.ts in the Evidence installation',
    );
  // Only the adapter's factory and reset function form the downstream API.
  const source = core
    .toString('utf8')
    .replaceAll('\r\n', '\n')
    .replace(/^export /gm, '');
  return `import { http } from 'msw';\n\n${source}${adapter}`;
}
