import { createServer } from 'node:http';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { AddressInfo } from 'node:net';
import {
  allowedCallerRoleRefs,
  createHttpDispatcher,
} from '@evidence-poc/evidence-api';
import {
  createFulfillmentRuntime,
  exampleCapabilityResults,
} from '@evidence-poc/evidence-model-core';
import { equalJsonData } from '@evidence-poc/evidence-schema';
import type { SuiteFlow, SuiteStep } from '../../compiler/types.js';
import { domainSeedResourceId } from '../../pathValues.js';
import { field, webUrl } from '../httpNavigation.js';
import type { StubContracts } from './loadStubContracts.js';
import { bindEvidenceIds } from '../../suite/evidenceIds.js';

/** Each HTTP request replays its flow step's clock, capability results and causal captures. */
export async function startContractStubs(
  contracts: StubContracts,
  flow: Pick<SuiteFlow, 'domainSeeds' | 'steps'>,
  destination: (step: SuiteStep) => string = (step) => step.contextRef,
  evidenceIds: ReadonlyMap<string, string> = new Map(),
  options: { defaultTestRole?: boolean; mountAggregate?: boolean } = {},
) {
  const source = contracts.values().next().value;
  const aggregate = options.mountAggregate
    ? [...contracts.values()].flatMap(({ operations }) => operations)
    : undefined;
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
  const server =
    dispatcher && runtime
      ? createServer(async (req, res) => {
          const reply = (
            status: number,
            body: unknown,
            headers: Record<string, string> = {
              'content-type': 'application/json',
            },
          ) =>
            res
              .writeHead(status, headers)
              .end(status === 304 ? undefined : JSON.stringify(body));
          try {
            const pathname = webUrl(
              req.url ?? '/',
              'http://localhost',
            ).pathname;
            const [, contextId, scopedPath] =
              /^\/([^/]+)(\/.*)$/.exec(pathname) ?? [];
            const path = aggregate ? pathname : scopedPath;
            const operations =
              aggregate ??
              (contextId ? contracts.get(contextId)?.operations : undefined);
            const operation =
              path &&
              operations?.find(
                (op) => op.route.method === req.method && op.pattern.test(path),
              );
            if (!operation || !path)
              return reply(404, { code: 'route.missing' });
            const { route } = operation;
            const role = String(
              req.headers['x-evidence-role'] ??
                (options.defaultTestRole
                  ? allowedCallerRoleRefs(route)[0]
                  : undefined) ??
                '',
            );
            let body: unknown = {};
            if (route.method === 'POST') {
              const mediaType = req.headers['content-type']
                ?.split(';')[0]
                ?.trim()
                .toLowerCase();
              if (mediaType !== 'application/json') {
                req.resume();
                return reply(400, {
                  code: 'request.malformed',
                  message: 'Expected application/json.',
                });
              }
              const chunks: Buffer[] = [];
              for await (const chunk of req) chunks.push(chunk);
              try {
                body = JSON.parse(
                  new TextDecoder('utf-8', { fatal: true }).decode(
                    Buffer.concat(chunks),
                  ),
                );
              } catch {
                return reply(400, {
                  code: 'request.malformed',
                  message: 'Invalid JSON body.',
                });
              }
            }
            const candidates = flow.steps.filter(
              (step) =>
                destination(step) ===
                  (aggregate ? route.contextRef : contextId) &&
                step.route.method === req.method &&
                step.route.path === route.path &&
                step.actingRoleRef === role &&
                equalJsonData(bindEvidenceIds(step.inputs, evidenceIds), body),
            );
            const step =
              candidates.find(
                (s) => s.ref === req.headers['x-evidence-step'],
              ) ?? (candidates.length === 1 ? candidates[0] : undefined);
            const expectedId = step?.assertions['$["id"]'];
            const asOf =
              req.headers['x-evidence-asof'] ?? step?.asOf ?? runtime.clock();
            if (typeof asOf !== 'string')
              return reply(422, { code: 'input.invalid' });
            const inputError = operation.inspect?.(body).hasDrift
              ? body !== null &&
                typeof body === 'object' &&
                !Array.isArray(body) &&
                Object.keys(body).some(
                  (key) => !route.fields.some((field) => field.name === key),
                )
                ? 'input.forbiddenField'
                : 'input.invalid'
              : undefined;
            const response = fixtures.run(
              bindEvidenceIds(step?.capabilityResults ?? {}, evidenceIds),
              () =>
                dispatcher.handle({
                  method: route.method,
                  path,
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
              const created = runtime.instances().at(-1);
              if (created) ids.set(step.ref, created.instanceId);
            }
            return reply(response.status, response.body, response.headers);
          } catch (error) {
            return reply(500, {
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
        `http://127.0.0.1:${address.port}${aggregate ? '' : `/${contextId}`}${pathname}${search}`,
      );
    },
    async close() {
      if (!server) return;
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
