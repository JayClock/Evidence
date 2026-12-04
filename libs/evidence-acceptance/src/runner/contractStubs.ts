import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import {
  assertOpenApiContract,
  createHttpDispatcher,
  loadModel,
  loadModelFromDocument,
  type EvidenceApiSnapshot,
  type DeliveryRoute,
  hypermediaFormatOf,
  readPublishedProjection,
  type DeliveryContract,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api';
import {
  createFulfillmentRuntime,
  jsonValuesEqual,
  resolveStorySteps,
  resolveStoryFixtures,
} from '@evidence-poc/evidence-model-core';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  checkWorkspacePath,
  contextContractPath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import type { SuiteFlow, SuiteStep } from '../delivery/scenarioProjector.js';
import { createDriftInspector } from './driftInspector.js';
import { field, webUrl } from './httpNavigation.js';

interface StubOperation {
  route: DeliveryRoute;
  pattern: RegExp;
  inspect?: ReturnType<typeof createDriftInspector>;
}
interface StubContext {
  model: DomainModelDocument;
  projection: EvidenceApiSnapshot;
  operations: StubOperation[];
}
export type StubContracts = ReadonlyMap<string, StubContext>;

const segments = (template: string) => template.split(/\{([^{}]+)\}/g);

export async function loadStubContracts(
  workspaceRoot: string,
  contextIds: readonly string[],
  modelId: string,
  expectedFormat: HypermediaFormat,
): Promise<StubContracts> {
  if (!contextIds.length) return new Map();
  const projection = readPublishedProjection(workspaceRoot);
  if (
    projection.modelId !== modelId ||
    projection.hypermediaFormat !== expectedFormat
  )
    throw new Error(
      'Published projection does not match the acceptance model or hypermedia format. Run evidence export.',
    );
  const { index } = await loadModel(workspacePaths(workspaceRoot).model);
  if (
    !index ||
    index.document.manifest.id !== modelId ||
    (projection.digests.model !== index.modelDigest &&
      projection.digests.model !==
        loadModelFromDocument(index.document).index?.modelDigest)
  )
    throw new Error(
      'Stub execution requires the matching exported model. Run evidence export.',
    );
  return new Map(
    await Promise.all(
      contextIds.map(async (contextId) => {
        const file = contextContractPath(workspaceRoot, contextId);
        checkWorkspacePath(workspaceRoot, file, 'file');
        let document: DeliveryContract;
        try {
          document = JSON.parse(
            await readFile(file, 'utf8'),
          ) as DeliveryContract;
          await assertOpenApiContract(document);
        } catch (error) {
          throw new Error(
            `Cannot load stub contract for ${contextId}. Run evidence export --openapi or supply --stub-map.`,
            { cause: error },
          );
        }
        if (hypermediaFormatOf(document) !== expectedFormat)
          throw new Error(
            `Stub contract ${file} has a different hypermedia format than the acceptance suite`,
          );
        const owned = new Map(
          projection.routes
            .filter((route) => route.contextRef === contextId)
            .map((route) => [`${route.method} ${route.path}`, route]),
        );

        const operations: StubOperation[] = [];
        for (const [route, methods] of Object.entries(document.paths)) {
          const parts = segments(route);
          for (const verb of ['get', 'post'] as const) {
            const contract = methods[verb];
            if (!contract) continue;
            const method = verb === 'get' ? 'GET' : 'POST';
            const metadata = owned.get(`${method} ${route}`);
            if (!metadata || metadata.operationId !== contract.operationId)
              throw new Error(
                `Stub operation ${method} ${route} disagrees with projection.json`,
              );
            const schema = field(
              field(field(contract.requestBody, 'content'), 'application/json'),
              'schema',
            );
            operations.push({
              route: metadata,
              pattern: new RegExp(
                `^${parts.map((part, index) => (index % 2 ? '([^/]+)' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`,
              ),
              ...(schema !== null &&
                typeof schema === 'object' && {
                  inspect: createDriftInspector({
                    ...schema,
                    components: document.components,
                  }),
                }),
            });
          }
        }
        if (operations.length !== owned.size)
          throw new Error(`Incomplete stub contract for ${contextId}`);
        return [
          contextId,
          { model: index.document, projection, operations },
        ] as const;
      }),
    ),
  );
}

/** The flow supplies explicit test clocks, service values and causal captures to real HTTP operations. */
export async function startContractStubs(
  contracts: StubContracts,
  flow: SuiteFlow,
  destination: (step: SuiteStep) => string = (step) => step.contextRef,
) {
  const source = contracts.values().next().value;
  const runtime =
    source &&
    createFulfillmentRuntime(source.model, {
      clock: () => flow.steps[0]?.asOf ?? new Date().toISOString(),
      idGenerator: (key, n) => `${key}-${n}`,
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
  const examples = new Map(
    source?.model.stories.some((s) => s.id === flow.id)
      ? [
          ...resolveStoryFixtures(source.model, flow.id),
          ...resolveStorySteps(source.model, flow.id),
        ].map((e) => [e.ref, e.values])
      : [],
  );
  const ids = new Map<string, string>();
  const parents = (step: SuiteStep) =>
    step.dependencies.flatMap((ref) => ids.get(ref) ?? []);
  const serviceValues = (
    route: DeliveryRoute,
    values: Readonly<Record<string, unknown>>,
  ) =>
    Object.fromEntries(
      route.outputFields
        .filter(
          (f) => f.reason === 'service-value' && Object.hasOwn(values, f.name),
        )
        .map((f) => [f.name, values[f.name]]),
    );
  const server =
    dispatcher && runtime
      ? createServer(async (req, res) => {
          const reply = (
            status: number,
            body: unknown,
            headers: Record<string, string> = {
              'content-type': 'application/json',
            },
          ) => res.writeHead(status, headers).end(JSON.stringify(body));
          try {
            const [, contextId, path] =
              /^\/([^/]+)(\/.*)$/.exec(
                webUrl(req.url ?? '/', 'http://localhost').pathname,
              ) ?? [];
            const operation =
              contextId &&
              path &&
              contracts
                .get(contextId)
                ?.operations.find(
                  (op) =>
                    op.route.method === req.method && op.pattern.test(path),
                );
            if (!operation || !path)
              return reply(404, { code: 'route.missing' });
            const role = String(req.headers['x-evidence-role'] ?? '');
            const chunks: Buffer[] = [];
            for await (const chunk of req) chunks.push(chunk);
            let body: unknown = {};
            if (chunks.length)
              try {
                body = JSON.parse(Buffer.concat(chunks).toString());
              } catch {
                return reply(422, {
                  error: 'INVALID_INPUT',
                  code: 'input.invalid',
                });
              }
            const { route } = operation;
            const candidates = flow.steps.filter(
              (step) =>
                destination(step) === contextId &&
                step.route.method === req.method &&
                step.route.path === route.path &&
                step.actingRoleRef === role &&
                jsonValuesEqual(step.inputs, body),
            );
            const step =
              candidates.find(
                (s) => s.ref === req.headers['x-evidence-step'],
              ) ?? (candidates.length === 1 ? candidates[0] : undefined);
            const values = (step && examples.get(step.ref)) ?? {};
            const asOf =
              req.headers['x-evidence-asof'] ?? step?.asOf ?? runtime.clock();
            if (typeof asOf !== 'string')
              return reply(422, { code: 'input.invalid' });
            if (operation.inspect?.(body).hasDrift)
              return reply(422, {
                error: 'INVALID_INPUT',
                code: Object.keys(body ?? {}).some(
                  (k) => !route.fields.some((f) => f.name === k),
                )
                  ? 'input.forbiddenField'
                  : 'input.invalid',
              });
            const response = dispatcher.handle({
              method: route.method,
              path,
              asOf,
              headers: { 'x-evidence-role': role },
              body,
              injectedServiceValues: serviceValues(route, values),
              parentInstanceIds: step ? parents(step) : [],
              injectedInstanceId:
                typeof field(body, 'id') === 'string'
                  ? String(field(body, 'id'))
                  : step && typeof values.id === 'string'
                    ? values.id
                    : undefined,
            });
            if (step && response.status < 300 && response.headers.Location) {
              const created = runtime.instances().at(-1);
              if (created) ids.set(step.ref, created.instanceId);
            }
            return reply(response.status, response.body, response.headers);
          } catch (error) {
            return reply(500, {
              error: error instanceof Error ? error.message : String(error),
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
          : step.ref;
      const result = runtime.dispatch({
        entityRef: route.entityRef,
        parentInstanceIds: parents(step),
        actingRoleRef: step.actingRoleRef,
        asOf: step.asOf,
        callerInputs: step.inputs,
        injectedInstanceId: id,
        injectedServiceValues: serviceValues(
          route,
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
