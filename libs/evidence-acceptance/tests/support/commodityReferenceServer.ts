import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  createServer,
  request,
  type IncomingMessage,
  type OutgoingHttpHeaders,
} from 'node:http';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { buffer } from 'node:stream/consumers';
import type { AuthProfiles } from '../../src/runner/index.js';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import { exampleRoot } from './fulfillmentExamples.js';

const root = exampleRoot('commodity-rfp');

export async function loadCommodityAuthProfiles(): Promise<AuthProfiles> {
  const { flows } = await readAcceptanceSuite(
    join(root, '.evidence/acceptance'),
  );
  const roles = new Set(
    flows.flatMap(({ steps }) =>
      steps.map(({ actingRoleRef }) => actingRoleRef),
    ),
  );
  // The example's loopback server accepts fixture actors scoped to tenant a or b.
  return {
    primary: Object.fromEntries(
      Array.from(roles, (role) => [role, { actor: `fixture-a:${role}` }]),
    ),
    foreign: Object.fromEntries(
      Array.from(roles, (role) => [role, { actor: `fixture-b:${role}` }]),
    ),
  };
}

export async function startCommodityReferenceServer() {
  const child = spawn(process.execPath, ['reference-server/server.mjs'], {
    cwd: root,
    env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const closed = once(child, 'close');
  const close = async () => {
    child.kill();
    await closed;
  };
  const output = createInterface({ input: child.stdout });
  try {
    const [line] = await Promise.race([
      once(output, 'line', { signal: AbortSignal.timeout(5_000) }),
      closed.then(([code, signal]) => {
        throw new Error(
          `Commodity reference server exited before listening (${code ?? signal})`,
        );
      }),
    ]);
    const url =
      /^commodity-rfp reference server listening on (http:\/\/127\.0\.0\.1:\d+)$/.exec(
        line,
      )?.[1];
    if (!url)
      throw new Error(`Unexpected commodity server startup output: ${line}`);
    return { url, close };
  } catch (error) {
    await close();
    throw error;
  } finally {
    output.close();
  }
}

interface ObservedRequest {
  method: string;
  path: string;
}

/** Observe loopback traffic and inject a fault into one HTTP response at a time. */
export async function observeCommodityReferenceServer(
  change?: (
    call: ObservedRequest,
    status: number,
    body: Buffer,
  ) =>
    | { status: number; body: Buffer; headers?: OutgoingHttpHeaders }
    | null
    | undefined,
) {
  const backend = await startCommodityReferenceServer();
  const calls: ObservedRequest[] = [];
  const injected: ObservedRequest[] = [];
  const observer = createServer(async (incoming, outgoing) => {
    const method = incoming.method!;
    const path = incoming.url!;
    const call = { method, path };
    calls.push(call);
    try {
      const forwarded = request(`${backend.url}${path}`, {
        method,
        headers: incoming.headers,
      });
      const response = once(forwarded, 'response');
      incoming.pipe(forwarded);
      const [received] = (await response) as [IncomingMessage];
      const status = received.statusCode!;
      const body = await buffer(received);
      const changed = change?.(call, status, body);
      if (changed !== undefined) injected.push(call);
      if (changed === null) {
        outgoing.destroy();
        return;
      }
      const headers = received.headers;
      if (changed) {
        delete headers['transfer-encoding'];
        headers['content-length'] = String(changed.body.length);
        Object.assign(headers, changed.headers);
      }
      outgoing.writeHead(changed?.status ?? status, headers);
      outgoing.end(changed?.body ?? body);
    } catch (error) {
      outgoing.destroy(error as Error);
    }
  });
  try {
    observer.listen(0, '127.0.0.1');
    await once(observer, 'listening');
    const address = observer.address();
    if (!address || typeof address === 'string')
      throw Error('Expected a loopback observer address');
    return {
      url: `http://127.0.0.1:${address.port}`,
      calls,
      injected,
      async close() {
        try {
          await observer[Symbol.asyncDispose]();
        } finally {
          await backend.close();
        }
      },
    };
  } catch (error) {
    await backend.close();
    throw error;
  }
}
