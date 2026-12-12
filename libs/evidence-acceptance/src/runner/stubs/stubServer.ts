import { serve, type ServerType } from '@hono/node-server';
import { Hono, type Context as HttpContext } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { MIMEType } from 'node:util';
import { OpenAPIBackend, type Context, type Document } from 'openapi-backend';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { AddressInfo } from 'node:net';
import { createHttpDispatcher } from '@evidence/api';
import { problemBody, PROBLEM_MEDIA_TYPE } from '@evidence/api/delivery';
import {
  createFulfillmentRuntime,
  exampleCapabilityResults,
  readResponseField as field,
} from '@evidence/fulfillment';
import { equalJsonData } from '@evidence/schema';
import {
  domainSeedResourceId,
  type SuiteFlow,
  type SuiteStep,
} from '@evidence/acceptance-compiler';

import type { StubContract } from './loadStubContracts.js';
import { bindEvidenceIds } from '../../suite/evidenceIds.js';

/** Each HTTP request replays its flow step's clock, capability results and causal captures. */
export async function startContractStubs(
  source: StubContract | undefined,
  flow: Pick<SuiteFlow, 'domainSeeds' | 'steps'>,
  evidenceIds: ReadonlyMap<string, string> = new Map(),
  debug?: { roleOverrides?: ReadonlyMap<string, string> },
) {
  const contexts = new Set(source?.contextIds);
  const routesByOperation = new Map(
    source?.routes.map((route) => [route.operationId, route]),
  );
  const fixtures = new AsyncLocalStorage<
    NonNullable<SuiteStep['capabilityResults']>
  >();
  const runtime =
    source &&
    createFulfillmentRuntime(source.model, {
      clock: () => flow.steps[0]?.asOf ?? new Date().toISOString(),
      idGenerator: (key, n) => `${key}-${n}`,
      capabilities: {
        invoke({ roleKey, operation }) {
          const result = fixtures.getStore()?.[`${roleKey}.${operation}`];
          if (!result)
            throw new Error(
              `Missing capability fixture for ${roleKey}.${operation}`,
            );
          return result;
        },
      },
    });
  const dispatcher =
    source &&
    runtime &&
    createHttpDispatcher({
      document: source.model,
      runtime,
      routes: source.routes,
      hypermedia: {
        links: source.hypermedia,
        affordances: source.affordances,
      },
    });
  const ids = new Map<string, string>();
  if (runtime) {
    for (const seed of flow.domainSeeds) {
      const instanceId = domainSeedResourceId(seed.ref, seed.values);
      runtime.seedDomainFact({
        instanceId,
        entityRef: seed.entityRef,
        parentRefs: seed.dependsOn.map((ref) => ids.get(ref)!),
        values: seed.values,
      });
      ids.set(seed.ref, instanceId);
    }
  }
  const parents = (step: SuiteStep) =>
    step.dependencies.flatMap((ref) => ids.get(ref) ?? []);
  const app = new Hono();
  const problem = (http: HttpContext, status: number, code: string) =>
    new Response(
      JSON.stringify(
        problemBody(status, code, http.req.path.replace(/^\/[^/]+\//, '/')),
      ),
      { status, headers: { 'content-type': PROBLEM_MEDIA_TYPE } },
    );
  app.notFound((http) => problem(http, 404, 'route.missing'));
  app.onError((_error, http) => problem(http, 500, 'internal.error'));
  let backend: OpenAPIBackend | undefined;
  if (source && dispatcher && runtime) {
    function handle(
      context: Context<unknown>,
      http: HttpContext,
      contextId: string,
      pathname: string,
    ) {
      const route = routesByOperation.get(context.operation.operationId ?? '');
      const req = http.req;
      if (!route || route.contextRef !== contextId) return http.notFound();
      // The backend validates the JSON schema but does not reject unsupported
      // media types. Keep that transport error separate from domain input errors.
      const json = () => {
        try {
          return (
            new MIMEType(req.header('content-type') ?? '').essence ===
            'application/json'
          );
        } catch {
          return false;
        }
      };
      const errors = context.validation.errors ?? [];
      const hasBody = route.method !== 'GET' && route.method !== 'DELETE';
      if (
        (hasBody && !json()) ||
        errors.some(({ keyword }) => keyword === 'parse')
      )
        return problem(http, 400, 'request.malformed');
      const inputError = errors.length
        ? errors.some(
            ({ keyword }) =>
              keyword === 'additionalProperties' ||
              keyword === 'unevaluatedProperties',
          )
          ? 'input.forbiddenField'
          : 'input.invalid'
        : undefined;
      const role = req.header('x-evidence-role') ?? '';
      if (route.requiresAuth && !role)
        return problem(http, 401, 'auth.unauthenticated');
      const body = hasBody ? context.request.requestBody : {};
      const candidates = flow.steps.filter(
        (step) =>
          step.contextRef === contextId &&
          step.route.method === req.method &&
          step.route.path === route.path &&
          (debug?.roleOverrides?.get(step.ref) ?? step.actingRoleRef) ===
            role &&
          equalJsonData(bindEvidenceIds(step.inputs, evidenceIds), body),
      );
      const step =
        candidates.find((s) => s.ref === req.header('x-evidence-step')) ??
        (candidates.length === 1 ? candidates[0] : undefined);
      const expectedId = step?.assertions['$["id"]'];
      const asOf =
        req.header('x-evidence-asof') ?? step?.asOf ?? runtime?.clock();
      if (typeof asOf !== 'string') return problem(http, 422, 'input.invalid');
      const response = fixtures.run(
        bindEvidenceIds(step?.capabilityResults ?? {}, evidenceIds),
        () =>
          dispatcher!.handle({
            method: route.method,
            path: pathname,
            asOf,
            headers: {
              'x-evidence-role': role,
              'x-evidence-actor': req.header('x-evidence-actor'),
              accept: req.header('accept'),
              'if-match': req.header('if-match'),
              'if-none-match': req.header('if-none-match'),
            },
            body,
            inputError,
            parentInstanceIds: step ? parents(step) : [],
            injectedInstanceId:
              typeof expectedId === 'string' ? expectedId : undefined,
          }),
      );
      if (
        step &&
        !route.domainWrite &&
        response.status < 300 &&
        response.headers.Location
      ) {
        const created = runtime?.instances().at(-1);
        if (created) ids.set(step.ref, created.instanceId);
      }
      return response.status === 304 || response.status === 204
        ? new Response(null, {
            status: response.status,
            headers: response.headers,
          })
        : http.json(
            response.body,
            response.status as ContentfulStatusCode,
            response.headers,
          );
    }
    backend = new OpenAPIBackend({
      definition: source.document as Document,
      quick: true,
      validate: true,
      ignoreTrailingSlashes: false,
      ajvOpts: { strict: false, allErrors: true },
      customizeAjv: (_original, options) =>
        addFormats.default(new Ajv2020(options)),
      handlers: {
        notFound: (_context, http: HttpContext) => http.notFound(),
        notImplemented: handle,
        validationFail: handle,
      },
    });
    await backend.init();
    if (
      backend.getOperations().length !==
      source.routes.length + Number(Boolean(source.document.paths['/']?.get))
    )
      throw new Error('OpenAPI stub routing is incomplete');
  }
  let server: ServerType | undefined;
  if (backend && source && runtime) {
    const contract = backend;
    const scoped = new Map(
      [...contexts].map((contextId) => [
        contextId,
        createHttpDispatcher({
          document: source.model,
          runtime,
          routes: source.routes.filter(
            (route) => route.contextRef === contextId,
          ),
          hypermedia: {
            links: source.hypermedia,
            affordances: source.affordances,
          },
        }),
      ]),
    );
    app.all('/:contextId/*', async (c) => {
      const contextId = c.req.param('contextId');
      const url = new URL(c.req.url);
      const prefix = '/' + contextId;
      if (!contexts.has(contextId) || !url.pathname.startsWith(prefix + '/'))
        return c.notFound();
      const pathname = url.pathname.slice(prefix.length);
      if (
        pathname === '/openapi.json' &&
        ['GET', 'HEAD'].includes(c.req.method)
      )
        return c.json(source.document);
      if (
        pathname === '/' ||
        !['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(c.req.method) ||
        !contract.matchOperation({
          method: c.req.method,
          path: pathname,
          headers: c.req.header(),
        })
      ) {
        // A POST that failed OpenAPI routing must only probe for 404 vs 405.
        const response = scoped.get(contextId)!.handle({
          method: ['POST', 'PATCH', 'PUT', 'DELETE'].includes(c.req.method)
            ? 'UNSUPPORTED'
            : c.req.method,
          path: pathname + url.search,
          headers: c.req.header(),
        });
        return new Response(
          response.status === 204 ||
          response.status === 304 ||
          c.req.method === 'HEAD'
            ? null
            : JSON.stringify(response.body),
          response,
        );
      }
      return contract.handleRequest(
        {
          path: pathname + url.search,
          method: c.req.method,
          headers: c.req.header(),
          ...(['POST', 'PUT', 'PATCH'].includes(c.req.method) && {
            body: await c.req.text(),
          }),
        },
        c,
        contextId,
        pathname + url.search,
      );
    });
    server = await new Promise<ServerType>((resolve, reject) => {
      const listener = serve(
        { fetch: app.fetch, hostname: '127.0.0.1', port: 0 },
        () => {
          listener.off('error', reject);
          resolve(listener);
        },
      );
      listener.once('error', reject);
    });
  }
  return {
    recordResource(step: SuiteStep, pathname: string, value: unknown) {
      if (
        !source ||
        !runtime ||
        !value ||
        typeof value !== 'object' ||
        ids.has(step.ref)
      )
        return;
      const route = source.routes.find(
        (r) =>
          r.method === step.route.method &&
          r.path === step.route.path &&
          r.contextRef === step.contextRef,
      );
      if (!route || route.domainWrite || route.method !== 'POST') return;
      const id =
        typeof field(value, 'id') === 'string'
          ? String(field(value, 'id'))
          : decodeURIComponent(pathname.split('/').at(-1)!);
      const result = runtime.dispatch({
        entityRef: route.entityRef,
        routeId: route.id,
        parentInstanceIds: parents(step),
        actingRoleRef: step.actingRoleRef,
        asOf: step.asOf,
        callerInputs: bindEvidenceIds(step.inputs, evidenceIds),
        injectedInstanceId: id,
        injectedCapabilityResults: exampleCapabilityResults(
          route.capabilities,
          value as Record<string, unknown>,
        ),
      });
      if (!result.ok) throw new Error(`${pathname}: ${result.message}`);
      ids.set(step.ref, id);
    },
    address(contextId: string, pathname: string, search: string) {
      const address = server?.address() as AddressInfo | undefined;
      if (!address || !contexts.has(contextId))
        throw new Error(`Missing HTTP stub for ${contextId}`);
      return new URL(
        `http://127.0.0.1:${address.port}/${contextId}${pathname}${search}`,
      );
    },
    async close() {
      const listener = server;
      if (!listener) return;
      server = undefined;
      await new Promise<void>((resolve, reject) => {
        listener.close((error) => (error ? reject(error) : resolve()));
        if ('closeAllConnections' in listener) listener.closeAllConnections();
      });
    },
  };
}
