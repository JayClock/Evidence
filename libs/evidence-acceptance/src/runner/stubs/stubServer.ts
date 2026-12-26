import { serve, type ServerType } from '@hono/node-server';
import { Hono, type Context as HttpContext } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { MIMEType } from 'node:util';
import {
  OpenAPIBackend,
  type Document,
  type Operation,
  type Request as ContractRequest,
} from 'openapi-backend';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { AddressInfo } from 'node:net';
import { prepareHttpDispatcher } from '@evidence/api';
import {
  numericConstraints,
  problemBody,
  PROBLEM_MEDIA_TYPE,
} from '@evidence/api/delivery';
import {
  exampleCapabilityResults,
  prepareFulfillmentRuntime,
  readResponseField as field,
  type FulfillmentRuntime,
  type FactInstance,
  type RuntimePorts,
} from '@evidence/fulfillment';
import { equalJsonData } from '@evidence/schema';
import {
  fixedProblem,
  type FixedProblemCode,
  type OwnershipRejectionStatus,
} from '@evidence/delivery-contracts';
import {
  domainSeedResourceId,
  type SuiteFlow,
  type SuiteStep,
} from '@evidence/acceptance-compiler';

import type { StubContract } from './stubContract.js';
import { bindEvidenceIds } from '../../suite/evidenceIds.js';

// A request supplies a fresh store even when its stub shares this context with other flows.
const fixtures = new AsyncLocalStorage<
  NonNullable<SuiteStep['capabilityResults']>
>();

/** Match the OpenAPI backend's exact-path, then longest-literal precedence. */
function indexOperations(operations: readonly Operation[]) {
  const exact = new Map(
    operations.map((op) => [`${op.method} ${op.path}`, op]),
  );
  const templates = Map.groupBy(
    operations
      .filter(({ path }) => path.includes('{'))
      .map((op) => ({
        op,
        specificity: op.path.replace(/\{.*?\}/g, '').length,
        pattern: new RegExp(
          `^${op.path
            .split(/(\{[^}]+\})/g)
            .map((part, index) =>
              index % 2 ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
            )
            .join('')}$`,
        ),
      }))
      .sort((a, b) => b.specificity - a.specificity),
    ({ op }) => op.method,
  );
  return (method: string, pathname: string) => {
    const verb = method.toLowerCase();
    return (
      exact.get(`${verb} ${pathname}`) ??
      templates.get(verb)?.find(({ pattern }) => pattern.test(pathname))?.op
    );
  };
}

export function prepareStubContract(
  source: StubContract | undefined,
  defaultOwnershipRejectionStatus?: OwnershipRejectionStatus,
) {
  if (!source) return undefined;
  let runtimeFactory: ReturnType<typeof prepareFulfillmentRuntime> | undefined;
  const dispatchers = new Map<
    string | undefined,
    ReturnType<typeof prepareHttpDispatcher>
  >();
  const hypermedia = {
    links: source.hypermedia,
    affordances: source.affordances,
  };
  const initialize = async () => {
    const definition = structuredClone(source.document) as Document;
    let shareAjv = false;
    try {
      shareAjv = !/"\$(?:id|anchor|dynamicAnchor|recursiveAnchor)":/.test(
        JSON.stringify(definition),
      );
    } catch {
      // Leave unusual non-JSON documents with per-operation schema registries.
    }
    const validators = new Map<string, InstanceType<typeof Ajv2020>>();
    const router = new OpenAPIBackend({
      definition,
      quick: true,
      validate: true,
      coerceTypes: false,
      ignoreTrailingSlashes: false,
      ajvOpts: { strict: false, allErrors: true },
      customizeAjv: (_original, options) => {
        if (!shareAjv) return addFormats.default(new Ajv2020(options));
        // Body and parameter schemas use different coercion options. Add no
        // request schemas to the shared registry, so references stay local.
        const key = JSON.stringify(options);
        let validator = validators.get(key);
        if (!validator) {
          validator = addFormats.default(
            new Ajv2020({ ...options, addUsedSchema: false }),
          );
          validators.set(key, validator);
        }
        return validator;
      },
    });
    await router.init();
    const operations = router.getOperations();
    if (
      operations.length !==
      source.routes.length + Number(Boolean(source.document.paths['/']?.get))
    )
      throw new Error('OpenAPI stub routing is incomplete');
    return { backend: router, match: indexOperations(operations) };
  };
  let backend: ReturnType<typeof initialize> | undefined;
  return {
    source,
    contexts: new Set(source.contextIds),
    routesByOperation: new Map(
      source.routes.map((route) => [route.operationId, route]),
    ),
    createRuntime: (ports: RuntimePorts) =>
      (runtimeFactory ??= prepareFulfillmentRuntime(source.model))(ports),
    createDispatcher(
      runtime: FulfillmentRuntime,
      context?: string,
    ): ReturnType<ReturnType<typeof prepareHttpDispatcher>> {
      let factory = dispatchers.get(context);
      if (!factory) {
        const routes =
          context === undefined
            ? source.routes
            : source.routes.filter(({ contextRef }) => contextRef === context);
        factory = prepareHttpDispatcher({
          document: source.model,
          routes,
          hypermedia,
          ownershipRejectionStatus:
            source.ownershipRejectionStatus ?? defaultOwnershipRejectionStatus,
        });
        dispatchers.set(context, factory);
      }
      return factory(runtime);
    },
    getBackend: () =>
      (backend ??= initialize().catch((error) => {
        backend = undefined;
        throw error;
      })),
  };
}

/** Each HTTP request replays its flow step's clock, capability results and causal captures. */
export async function startContractStubs(
  input: StubContract | ReturnType<typeof prepareStubContract>,
  flow: Pick<SuiteFlow, 'domainSeeds' | 'steps'>,
  evidenceIds: ReadonlyMap<string, string> = new Map(),
  debug?: { roleOverrides?: ReadonlyMap<string, string> },
) {
  const contract =
    input && ('getBackend' in input ? input : prepareStubContract(input));
  const source = contract?.source;
  const runtime = contract?.createRuntime({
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
  if (runtime && source?.readFixtures) {
    const records = new Map<string, FactInstance>();
    for (const [key, rows] of Object.entries(source.readFixtures)) {
      const entity = source.model.entities.find((e) => e.key === key);
      if (!entity || !('contextRef' in entity))
        throw new Error(`Unknown reference data ${key}`);
      for (const values of rows)
        records.set(values.id, {
          instanceId: values.id,
          entityKey: key,
          entityRef: entity.id,
          contextRef: entity.contextRef,
          values,
          parentRefs: [],
        });
    }
    const { get, instances } = runtime;
    runtime.get = (id) => get(id) ?? records.get(id);
    runtime.instances = (ref) => [
      ...instances(ref),
      ...[...records.values()].filter((row) => !ref || ref === row.entityRef),
    ];
  }
  const ids = new Map<string, string>();
  const seeds = new Map(flow.domainSeeds.map((seed) => [seed.ref, seed]));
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
  const problem = (http: HttpContext, code: FixedProblemCode) => {
    const { status } = fixedProblem(code);
    return new Response(
      JSON.stringify(
        problemBody(status, code, http.req.path.replace(/^\/[^/]+\//, '/')),
      ),
      { status, headers: { 'content-type': PROBLEM_MEDIA_TYPE } },
    );
  };
  app.notFound((http) => problem(http, 'route.missing'));
  app.onError((_error, http) => problem(http, 'internal.error'));
  let server: ServerType | undefined;
  if (contract && runtime) {
    const { source, contexts, routesByOperation } = contract;
    const { backend, match } = await contract.getBackend();
    const dispatcher = contract.createDispatcher(runtime);
    const operationKey = (context: string, method: string, path: string) =>
      `${context}\0${method}\0${path}`;
    const stepsByOperation = Map.groupBy(flow.steps, (step) =>
      operationKey(step.contextRef, step.route.method, step.route.path),
    );
    const stepsByRef = Map.groupBy(flow.steps, ({ ref }) => ref);
    function stepFor(
      key: string,
      ref: string | undefined,
      role: string,
      body: unknown,
    ) {
      const matches = (step: SuiteStep) =>
        (debug?.roleOverrides?.get(step.ref) ?? step.actingRoleRef) === role &&
        equalJsonData(bindEvidenceIds(step.inputs, evidenceIds), body);
      const tagged =
        ref === undefined
          ? undefined
          : stepsByRef
              .get(ref)
              ?.find(
                (step) =>
                  operationKey(
                    step.contextRef,
                    step.route.method,
                    step.route.path,
                  ) === key && matches(step),
              );
      if (tagged) return tagged;
      let only: SuiteStep | undefined;
      for (const step of stepsByOperation.get(key) ?? []) {
        if (!matches(step)) continue;
        if (only) return undefined;
        only = step;
      }
      return only;
    }
    const handle = (
      operation: Operation,
      http: HttpContext,
      contextId: string,
      request: ContractRequest,
    ) => {
      const route = routesByOperation.get(operation.operationId ?? '');
      const req = http.req;
      if (!route || route.contextRef !== contextId) return http.notFound();
      let body: unknown = request.body;
      if (typeof body === 'string' && body) {
        try {
          body = JSON.parse(body);
        } catch {
          // Retain the wire text for the schema validator's parse diagnostic.
        }
      }
      // A parsed string can itself look like JSON. Keep its original quoting
      // for the validator, which also parses string inputs.
      const validationRequest =
        typeof body === 'object' ? { ...request, body } : request;
      // The dispatcher evaluates the real If-Match against the aggregate. A
      // missing or malformed version is a 412 precondition failure.
      const errors =
        backend.validateRequest(
          route.domainWrite?.requiresIfMatch
            ? {
                ...validationRequest,
                headers: {
                  ...request.headers,
                  'if-match': '"aggregate-version"',
                },
              }
            : validationRequest,
          operation,
        ).errors ?? [];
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
      const hasBody = route.method !== 'GET' && route.method !== 'DELETE';
      if (
        (hasBody && !json()) ||
        errors.some(({ keyword }) => keyword === 'parse')
      )
        return problem(http, 'request.malformed');
      // Bounds projected from CEL describe successful writes. Let the dispatcher
      // check primitive types and run the rule so the rejection identifies it.
      const inputErrors = errors.filter(({ keyword, instancePath, params }) => {
        if (
          keyword !== 'minimum' &&
          keyword !== 'maximum' &&
          keyword !== 'exclusiveMinimum' &&
          keyword !== 'exclusiveMaximum'
        )
          return true;
        const field = /^\/requestBody\/([^/]+)$/u.exec(instancePath)?.[1];
        if (!field || typeof params.limit !== 'number') return true;
        return numericConstraints(route).get(field)?.[keyword] !== params.limit;
      });
      const inputError = inputErrors.length
        ? inputErrors.some(
            ({ keyword }) =>
              keyword === 'additionalProperties' ||
              keyword === 'unevaluatedProperties',
          )
          ? 'input.forbiddenField'
          : 'input.invalid'
        : undefined;
      const role = req.header('x-evidence-role') ?? '';
      if (route.requiresAuth && !role)
        return problem(http, 'auth.unauthenticated');
      const inputs = hasBody ? body : {};
      const step = stepFor(
        operationKey(contextId, req.method, route.path),
        req.header('x-evidence-step'),
        role,
        inputs,
      );
      const expectedId = step?.assertions['$["id"]'];
      const asOf =
        req.header('x-evidence-asof') ?? step?.asOf ?? runtime.clock();
      if (typeof asOf !== 'string') return problem(http, 'input.invalid');
      const response = fixtures.run(
        bindEvidenceIds(step?.capabilityResults ?? {}, evidenceIds),
        () =>
          dispatcher.handle({
            method: route.method,
            path: request.path,
            asOf,
            headers: {
              'x-evidence-role': role,
              'x-evidence-actor': req.header('x-evidence-actor'),
              accept: req.header('accept'),
              'if-match': req.header('if-match'),
              'if-none-match': req.header('if-none-match'),
            },
            body: inputs,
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
        const id = field(response.body, 'id');
        const instanceId =
          typeof id === 'string'
            ? id
            : runtime.instances(route.entityRef).at(-1)?.instanceId;
        if (instanceId) ids.set(step.ref, instanceId);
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
    };
    const scoped = new Map<string, typeof dispatcher>();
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
      const method = c.req.method;
      const headers = c.req.header();
      const path = pathname + url.search;
      const operation =
        pathname !== '/' &&
        ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(method) &&
        match(method, backend.router.normalizePath(pathname));
      if (!operation) {
        let dispatcher = scoped.get(contextId);
        if (!dispatcher) {
          dispatcher = contract.createDispatcher(runtime, contextId);
          scoped.set(contextId, dispatcher);
        }
        // A POST that failed OpenAPI routing must only probe for 404 vs 405.
        const response = dispatcher.handle({
          method: ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)
            ? 'UNSUPPORTED'
            : method,
          path,
          headers,
        });
        return new Response(
          response.status === 204 ||
          response.status === 304 ||
          method === 'HEAD'
            ? null
            : JSON.stringify(response.body),
          response,
        );
      }
      return handle(operation, c, contextId, {
        path,
        method,
        headers,
        ...(['POST', 'PUT', 'PATCH'].includes(method) && {
          body: await c.req.text(),
        }),
      });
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
    recordDomainRead(step: SuiteStep, value: unknown) {
      const seed = seeds.get(step.ref);
      if (!runtime || !seed) return;
      const values = bindEvidenceIds(seed.values, evidenceIds);
      const instanceId = domainSeedResourceId(seed.ref, values);
      if (instanceId === ids.get(step.ref) || field(value, 'id') !== instanceId)
        return;

      // A live aggregate can supply a different ID from the authored seed.
      const parentRefs = seed.dependsOn.map((ref) => ids.get(ref)!);
      const existing = runtime.get(instanceId);
      if (!existing) {
        runtime.seedDomainFact({
          instanceId,
          entityRef: seed.entityRef,
          parentRefs,
          values,
        });
      } else if (
        existing.entityRef !== seed.entityRef ||
        existing.emittedAt !== undefined ||
        !equalJsonData(existing.values, values) ||
        !equalJsonData(existing.parentRefs, parentRefs)
      ) {
        throw new Error(
          `Domain preflight ${step.ref} conflicts with instance '${instanceId}'.`,
        );
      }
      ids.set(step.ref, instanceId);
    },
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
      if (!address || !contract?.contexts.has(contextId))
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
