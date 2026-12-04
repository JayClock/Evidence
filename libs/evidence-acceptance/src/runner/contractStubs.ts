import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import {
  assertOpenApiContract,
  HYPERMEDIA_MEDIA_TYPES,
  hypermediaFormatOf,
  readPublishedProjection,
  renderHypermedia,
  type DeliveryContract,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api';
import { parseResponsePath } from '@evidence-poc/evidence-api/delivery';
import {
  checkWorkspacePath,
  contextContractPath,
} from '@evidence-poc/evidence-model-io';
import type { SuiteFlow, SuiteStep } from '../delivery/scenarioProjector.js';
import { createDriftInspector } from './driftInspector.js';
import { field, webUrl } from './httpNavigation.js';

type Method = SuiteStep['route']['method'];
type Operation = NonNullable<DeliveryContract['paths'][string]['get']>;
type HypermediaType = (typeof HYPERMEDIA_MEDIA_TYPES)[HypermediaFormat];
interface StubOperation {
  route: string;
  method: Method;
  names: string[];
  pattern: RegExp;
  contract: Operation;
  navigation: ReturnType<typeof renderHypermedia>;
  itemPath: string;
  mediaType: HypermediaType;
  inspect?: ReturnType<typeof createDriftInspector>;
}
export type StubContracts = ReadonlyMap<string, readonly StubOperation[]>;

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
  const graph = {
    links: projection.hypermedia,
    affordances: projection.affordances,
  };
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
        const mediaType = HYPERMEDIA_MEDIA_TYPES[expectedFormat];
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
              route,
              method,
              itemPath: metadata.itemPath,
              navigation: renderHypermedia(graph, metadata.id, {
                format: expectedFormat,
                selfHref:
                  metadata.responseShape === 'collection'
                    ? route
                    : metadata.itemPath,
              }),
              contract,
              mediaType,
              names: parts.filter((_, index) => index % 2 === 1),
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
        return [contextId, operations] as const;
      }),
    ),
  );
}

function bind(template: string, parameters: ReadonlyMap<string, string>) {
  return template.replace(/\{([^{}]+)\}/g, (part, key: string) => {
    const value = parameters.get(key);
    return value === undefined ? part : encodeURIComponent(value);
  });
}

function answerOf(step: SuiteStep): unknown {
  let body: unknown = {};
  for (const [name, value] of Object.entries(step.assertions)) {
    const parts = parseResponsePath(name);
    if (!parts.length) {
      body = structuredClone(value);
      continue;
    }
    let current = body;
    for (const [index, part] of parts.entries()) {
      if (current === null || typeof current !== 'object')
        throw new Error(`Incompatible assertion ${name} in ${step.ref}`);
      const child =
        index === parts.length - 1
          ? structuredClone(value)
          : (field(current, part) ??
            (typeof parts[index + 1] === 'number' ? [] : {}));
      Object.defineProperty(current, part, {
        value: child,
        enumerable: true,
        writable: true,
        configurable: true,
      });
      current = child;
    }
  }
  return body;
}

interface StoredResource {
  step: SuiteStep;
  value: Record<string, unknown>;
  parameters: Map<string, string>;
}

function representation(
  operation: StubOperation,
  resource: StoredResource,
  locations: ReadonlyMap<string, string>,
) {
  const { _links: templates, _templates: forms } = operation.navigation;
  const results = new Map(
    resource.step.asyncPoll?.results.map(({ name, afterStepRef }) => [
      name,
      locations.get(afterStepRef),
    ]),
  );
  const links: [string, unknown][] = [];
  for (const [rel, value] of Object.entries(templates)) {
    const resolved = (Array.isArray(value) ? value : [value]).flatMap(
      ({ href, name }) => {
        const target =
          rel === 'ev:result'
            ? results.get(name ?? '')
            : rel === 'curies' || rel.startsWith('ev:capability-')
              ? href
              : bind(href, resource.parameters);
        return target === undefined
          ? []
          : [
              {
                href: target,
                ...(target.includes('{') && { templated: true }),
                ...(name !== undefined && { name }),
              },
            ];
      },
    );
    if (resolved.length)
      links.push([rel, Array.isArray(value) ? resolved : resolved[0]]);
  }
  const _links = Object.fromEntries(links);
  const actions = Object.entries(forms ?? {}).map(([key, template]) => [
    key,
    { ...template, target: bind(template.target, resource.parameters) },
  ]);
  return {
    ...resource.value,
    _links,
    ...(actions.length && { _templates: Object.fromEntries(actions) }),
  };
}

/** A flow owns its dependency fixtures. Both writes and subsequent reads go through HTTP. */
export async function startContractStubs(
  contracts: StubContracts,
  flow: SuiteFlow,
  destination: (step: SuiteStep) => string = (step) => step.contextRef,
) {
  const locations = new Map<string, string>();
  const byContext = new Map<
    string,
    {
      steps: SuiteStep[];
      resources: Map<string, StoredResource>;
      operations: readonly StubOperation[];
    }
  >();
  for (const [id, operations] of contracts) {
    const steps = flow.steps.filter((step) => destination(step) === id);
    byContext.set(id, { steps, resources: new Map(), operations });
  }
  const server = byContext.size
    ? createServer(async (req, res) => {
        const reply = (
          status: number,
          body: unknown,
          contentType = 'application/json',
        ) =>
          res
            .writeHead(status, { 'content-type': contentType })
            .end(JSON.stringify(body));
        try {
          const { pathname } = webUrl(req.url ?? '/', 'http://localhost');
          const [, id, publicPath] = /^\/([^/]+)(\/.*)$/.exec(pathname) ?? [];
          const stub = id && byContext.get(id);
          if (!stub || !publicPath)
            return reply(404, { error: 'UNKNOWN_STUB' });
          const { operations, steps, resources } = stub;
          const step = steps[0];
          const contract = operations.find(
            ({ method, route, pattern }) =>
              method === req.method &&
              route === step?.route.path &&
              pattern.test(publicPath) &&
              req.headers['x-evidence-role'] === step?.actingRoleRef,
          );
          if (!contract || !step) {
            const resource =
              req.method === 'GET' ? resources.get(publicPath) : undefined;
            const detail = operations.find(
              ({ method, pattern }) =>
                method === 'GET' && pattern.test(publicPath),
            );
            if (!resource || !detail)
              return reply(404, { error: 'STUB_OPERATION_NOT_FOUND' });
            return reply(
              200,
              representation(detail, resource, locations),
              detail.mediaType,
            );
          }
          const response = contract.contract.responses?.[String(step.status)];
          if (!response)
            throw new Error(
              `${step.ref}: HTTP ${step.status} is absent from the stub contract`,
            );
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk);
          if (
            step.status < 400 &&
            contract.inspect &&
            contract.inspect(JSON.parse(Buffer.concat(chunks).toString()))
              .hasDrift
          )
            return reply(422, { error: 'STUB_INPUT_OUTSIDE_CONTRACT' });
          const value = answerOf(step);
          steps.shift();
          if (![200, 201, 202].includes(step.status))
            return reply(step.status, value);
          const match = contract.pattern.exec(publicPath)!;
          const parameters = new Map(
            contract.names.map((name, index) => [
              name,
              decodeURIComponent(match[index + 1]!),
            ]),
          );
          const location =
            field(field(response, 'headers'), 'Location') && contract.itemPath;
          const resource: StoredResource = {
            step,
            value: value as Record<string, unknown>,
            parameters,
          };
          if (typeof location === 'string') {
            const param = segments(location)
              .filter((_, index) => index % 2 === 1)
              .at(-1);
            if (
              param &&
              !parameters.has(param) &&
              typeof resource.value.id === 'string'
            )
              parameters.set(param, resource.value.id);
            const href = bind(location, parameters);
            if (href.includes('{'))
              throw new Error(`${step.ref}: unbound stub Location '${href}'`);
            res.setHeader('location', href);
            resources.set(href, resource);
          }
          return reply(
            step.status,
            representation(contract, resource, locations),
            contract.mediaType,
          );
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
      const stub = byContext.get(step.contextRef);
      if (!stub || !value || typeof value !== 'object') return;
      const detail = stub.operations.find(
        (op) => op.method === 'GET' && op.pattern.test(pathname),
      );
      if (!detail) return;
      const match = detail.pattern.exec(pathname)!;
      const parameters = new Map(
        detail.names.map((name, index) => [
          name,
          decodeURIComponent(match[index + 1]!),
        ]),
      );
      stub.resources.set(pathname, {
        step,
        value: value as Record<string, unknown>,
        parameters,
      });
    },
    recordLocation(ref: string, href: string) {
      locations.set(ref, href);
    },
    address(contextId: string, pathname: string, search: string) {
      const address = server?.address() as AddressInfo | undefined;
      if (!address || !byContext.has(contextId))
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
