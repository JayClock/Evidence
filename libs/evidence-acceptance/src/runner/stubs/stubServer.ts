import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { text } from 'node:stream/consumers';
import { MIMEType } from 'node:util';
import { OpenAPIBackend, type Context, type Document } from 'openapi-backend';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { AddressInfo } from 'node:net';
import { createHttpDispatcher } from '@evidence-poc/evidence-api';
import {
  createFulfillmentRuntime,
  exampleCapabilityResults,
} from '@evidence-poc/evidence-model-core';
import { equalJsonData } from '@evidence-poc/evidence-schema';
import type { SuiteFlow, SuiteStep } from '../../compiler/types.js';
import { domainSeedResourceId } from '../../pathValues.js';
import { field } from '../../pathValues.js';
import { webUrl } from '../webUrl.js';
import type { StubContext, StubContracts } from './loadStubContracts.js';
import { bindEvidenceIds } from '../../suite/evidenceIds.js';

/** Each HTTP request replays its flow step's clock, capability results and causal captures. */
export async function startContractStubs(
  contracts: StubContracts,
  flow: Pick<SuiteFlow, 'domainSeeds' | 'steps'>,
  destination: (step: SuiteStep) => string = (step) => step.contextRef,
  evidenceIds: ReadonlyMap<string, string> = new Map(),
) {
  const source = contracts.values().next().value;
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
      routes: source.projection.routes,
      format: source.projection.hypermediaFormat,
      hypermedia: {
        links: source.projection.hypermedia,
        affordances: source.projection.affordances,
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
  function reply(
    res: ServerResponse,
    status: number,
    body: unknown,
    headers: Record<string, string> = { 'content-type': 'application/json' },
  ) {
    return res
      .writeHead(status, headers)
      .end(status === 304 ? undefined : JSON.stringify(body));
  }
  const backends = new Map<string, OpenAPIBackend>();
  if (dispatcher && runtime) {
    function handle(
      context: Context<unknown>,
      req: IncomingMessage,
      res: ServerResponse,
      source: StubContext,
      contextId: string,
      pathname: string,
    ) {
      const route = source.routes.get(context.operation.operationId ?? '');
      if (!route) return reply(res, 404, { code: 'route.missing' });
      // The backend validates the JSON schema but does not reject unsupported
      // media types. Keep that transport error separate from domain input errors.
      const json = () => {
        try {
          return (
            new MIMEType(req.headers['content-type'] ?? '').essence ===
            'application/json'
          );
        } catch {
          return false;
        }
      };
      const errors = context.validation.errors ?? [];
      if (
        (route.method === 'POST' && !json()) ||
        errors.some(({ keyword }) => keyword === 'parse')
      )
        return reply(res, 400, { code: 'request.malformed' });
      const inputError = errors.length
        ? errors.some(
            ({ keyword }) =>
              keyword === 'additionalProperties' ||
              keyword === 'unevaluatedProperties',
          )
          ? 'input.forbiddenField'
          : 'input.invalid'
        : undefined;
      const role = String(req.headers['x-evidence-role'] ?? '');
      const body = route.method === 'POST' ? context.request.requestBody : {};
      const candidates = flow.steps.filter(
        (step) =>
          destination(step) === contextId &&
          step.route.method === req.method &&
          step.route.path === route.path &&
          step.actingRoleRef === role &&
          equalJsonData(bindEvidenceIds(step.inputs, evidenceIds), body),
      );
      const step =
        candidates.find((s) => s.ref === req.headers['x-evidence-step']) ??
        (candidates.length === 1 ? candidates[0] : undefined);
      const expectedId = step?.assertions['$["id"]'];
      const asOf =
        req.headers['x-evidence-asof'] ?? step?.asOf ?? runtime?.clock();
      if (typeof asOf !== 'string')
        return reply(res, 422, { code: 'input.invalid' });
      const response = fixtures.run(
        bindEvidenceIds(step?.capabilityResults ?? {}, evidenceIds),
        () =>
          dispatcher!.handle({
            method: route.method,
            path: pathname,
            asOf,
            headers: {
              'x-evidence-role': role,
              'if-none-match': req.headers['if-none-match'],
            },
            body,
            inputError,
            parentInstanceIds: step ? parents(step) : [],
            injectedInstanceId:
              typeof expectedId === 'string' ? expectedId : undefined,
          }),
      );
      if (step && response.status < 300 && response.headers.Location) {
        const created = runtime?.instances().at(-1);
        if (created) ids.set(step.ref, created.instanceId);
      }
      return reply(res, response.status, response.body, response.headers);
    }
    for (const [id, contract] of contracts) {
      const backend = new OpenAPIBackend({
        definition: contract.document as Document,
        quick: true,
        validate: true,
        ignoreTrailingSlashes: false,
        ajvOpts: { strict: false, allErrors: true },
        customizeAjv: (_original, options) =>
          addFormats.default(new Ajv2020(options)),
        handlers: {
          notFound: (_context, _req, res) =>
            reply(res, 404, { code: 'route.missing' }),
          notImplemented: handle,
          validationFail: handle,
        },
      });
      await backend.init();
      if (backend.getOperations().length !== contract.routes.size)
        throw new Error(`OpenAPI routing is incomplete for ${id}`);
      backends.set(id, backend);
    }
  }
  const server = backends.size
    ? createServer(async (req, res) => {
        try {
          const url = webUrl(req.url ?? '/', 'http://localhost');
          const slash = url.pathname.indexOf('/', 1);
          const contextId = url.pathname.slice(1, slash);
          const pathname = url.pathname.slice(slash);
          const backend = backends.get(contextId);
          if (slash === -1 || !backend)
            return reply(res, 404, { code: 'route.missing' });
          return await backend.handleRequest(
            {
              path: pathname + url.search,
              method: req.method ?? '',
              headers: Object.fromEntries(
                Object.entries(req.headers).filter(
                  (entry): entry is [string, string | string[]] =>
                    entry[1] !== undefined,
                ),
              ),
              ...(req.method === 'POST' && { body: await text(req) }),
            },
            req,
            res,
            contracts.get(contextId),
            contextId,
            pathname,
          );
        } catch (error) {
          return reply(res, 500, {
            code: 'internal.error',
            message: error instanceof Error ? error.message : String(error),
          });
        }
      })
    : undefined;
  if (server)
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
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
      const route = source.projection.routes.find(
        (r) =>
          r.method === step.route.method &&
          r.path === step.route.path &&
          r.contextRef === step.contextRef,
      );
      if (!route || route.method !== 'POST') return;
      const id =
        typeof field(value, 'id') === 'string'
          ? String(field(value, 'id'))
          : decodeURIComponent(pathname.split('/').at(-1)!);
      const result = runtime.dispatch({
        entityRef: route.entityRef,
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
      if (!address || !contracts.has(contextId))
        throw new Error(`Missing HTTP stub for ${contextId}`);
      return new URL(
        `http://127.0.0.1:${address.port}/${contextId}${pathname}${search}`,
      );
    },
    async close() {
      if (!server) return;
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
