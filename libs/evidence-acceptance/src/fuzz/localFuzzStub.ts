import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFile } from 'node:fs/promises';
import { text } from 'node:stream/consumers';
import { MIMEType } from 'node:util';
import path from 'node:path';
import { createLogger } from '@stoplight/prism-core';
import {
  createInstance,
  ProblemJsonError,
  type IHttpRequest,
} from '@stoplight/prism-http';
import {
  checkWorkspacePath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import { prismOperations } from '../runner/localOpenApi.js';

/** A loopback-only, stateless mock of the aggregate release contract. */
export async function startLocalFuzzStub(workspaceRoot: string) {
  const file = path.join(workspacePaths(workspaceRoot).release, 'openapi.json');
  checkWorkspacePath(workspaceRoot, file, 'file');
  const operations = (
    await prismOperations(JSON.parse(await readFile(file, 'utf8')))
  ).map((operation) => ({ ...operation, callbacks: undefined }));
  const logger = createLogger('evidence-contract-mock');
  logger.level = 'silent';
  const prism = createInstance(
    {
      mock: { dynamic: false },
      validateRequest: true,
      validateResponse: true,
      checkSecurity: false,
      errors: true,
      isProxy: false,
      upstreamProxy: undefined,
    },
    { logger },
  );
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const query: Record<string, string | string[]> = Object.create(null);
      for (const key of url.searchParams.keys()) {
        const values = url.searchParams.getAll(key);
        query[key] = values.length === 1 ? values[0]! : values;
      }
      const malformed = () =>
        res
          .writeHead(400, { 'content-type': 'application/json' })
          .end(JSON.stringify({ code: 'request.malformed' }));
      const type = req.headers['content-type'];
      let mediaType: string | undefined;
      try {
        if (type !== undefined) mediaType = new MIMEType(type).essence;
      } catch {
        req.resume();
        malformed();
        return;
      }
      const bodyText = await text(req);
      let body: unknown = bodyText || undefined;
      if (bodyText && /(?:\/json|\+json)$/.test(mediaType ?? '')) {
        try {
          body = JSON.parse(bodyText);
        } catch {
          malformed();
          return;
        }
      }
      const result = await prism.request(
        {
          method: req.method?.toLowerCase() as IHttpRequest['method'],
          url: { path: url.pathname, query },
          headers: Object.fromEntries(
            Object.entries(req.headers).flatMap(([name, value]) =>
              value === undefined
                ? []
                : [[name, Array.isArray(value) ? value.join(', ') : value]],
            ),
          ),
          body,
        },
        operations,
      )();
      if (result._tag === 'Left') {
        const problem =
          result.left instanceof ProblemJsonError
            ? ProblemJsonError.toProblemJson(result.left)
            : { status: 500, title: 'Contract mock failed' };
        res
          .writeHead(problem.status, {
            'content-type': 'application/problem+json',
          })
          .end(JSON.stringify(problem));
        return;
      }
      const output = result.right.output;
      const contentType = new Headers(output.headers).get('content-type') ?? '';
      res
        .writeHead(output.statusCode, output.headers)
        .end(
          output.body === undefined
            ? undefined
            : /(?:\/json|\+json)(?:;|$)/i.test(contentType)
              ? JSON.stringify(output.body)
              : String(output.body),
        );
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    targetUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    },
  };
}
