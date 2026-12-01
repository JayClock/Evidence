import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import {
  assertOpenApiContract,
  type DeliveryContract,
} from '@evidence-poc/evidence-api';
import { parseResponsePath } from '@evidence-poc/evidence-api/delivery';
import {
  checkWorkspacePath,
  serviceContractPath,
} from '@evidence-poc/evidence-model-io';
import type { SuiteFlow, SuiteStep } from '../delivery/scenarioProjector.js';
import { createDriftInspector } from './driftInspector.js';
import { field, webUrl } from './httpNavigation.js';

type Method = SuiteStep['route']['method'];
type Operation = NonNullable<DeliveryContract['paths'][string]['get']>;
interface StubOperation {
  route: string;
  method: Method;
  names: string[];
  pattern: RegExp;
  contract: Operation;
  inspect?: ReturnType<typeof createDriftInspector>;
}
export type StubContracts = ReadonlyMap<string, readonly StubOperation[]>;

const segments = (template: string) => template.split(/\{([^{}]+)\}/g);

export async function loadStubContracts(
  workspaceRoot: string,
  serviceIds: readonly string[],
  modelId: string,
): Promise<StubContracts> {
  return new Map(
    await Promise.all(
      serviceIds.map(async (serviceId) => {
        const file = serviceContractPath(workspaceRoot, serviceId);
        checkWorkspacePath(workspaceRoot, file, 'file');
        let document: DeliveryContract;
        try {
          document = JSON.parse(
            await readFile(file, 'utf8'),
          ) as DeliveryContract;
          await assertOpenApiContract(document);
        } catch (error) {
          throw new Error(
            `Cannot load stub contract for ${serviceId}. Run evidence export --openapi or supply --stub-map.`,
            { cause: error },
          );
        }
        if (
          document['x-evidence-service'] !== serviceId ||
          document['x-evidence-model'] !== modelId
        )
          throw new Error(
            `Stub contract ${file} belongs to another service or model`,
          );
        const operations: StubOperation[] = [];
        for (const [route, methods] of Object.entries(document.paths)) {
          const parts = segments(route);
          for (const verb of ['get', 'post'] as const) {
            const contract = methods[verb];
            if (!contract) continue;
            const schema = field(
              field(field(contract.requestBody, 'content'), 'application/json'),
              'schema',
            );
            operations.push({
              route,
              method: verb === 'get' ? 'GET' : 'POST',
              contract,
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
        return [serviceId, operations] as const;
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
  response: unknown,
  resource: StoredResource,
  resources: ReadonlyMap<string, StoredResource>,
) {
  const templates = field(
    field(field(response, 'content'), 'application/hal+json'),
    'x-evidence-link-templates',
  );
  const results = new Map(
    resource.step.asyncPoll?.additionalResults?.map(({ rel, afterStepRef }) => [
      rel,
      afterStepRef,
    ]),
  );
  if (
    resource.step.asyncPoll?.expectedResultRel &&
    resource.step.asyncPoll.afterStepRef
  )
    results.set(
      resource.step.asyncPoll.expectedResultRel,
      resource.step.asyncPoll.afterStepRef,
    );
  const links: [string, unknown][] = [];
  if (templates && typeof templates === 'object') {
    for (const [rel, template] of Object.entries(templates)) {
      if (field(template, 'breachBranch')) continue;
      if (rel.startsWith('result:')) {
        const match = [...resources].find(
          ([, candidate]) => candidate.step.ref === results.get(rel),
        );
        if (match) links.push([rel, { href: match[0], method: 'GET' }]);
        continue;
      }
      const href = field(template, 'href');
      if (typeof href !== 'string') continue;
      const target = bind(href, resource.parameters);
      const method = field(template, 'method');
      links.push([
        rel,
        {
          href: target,
          ...(target.includes('{') && { templated: true }),
          ...(typeof method === 'string' && { method }),
        },
      ]);
    }
  }
  return { ...resource.value, _links: Object.fromEntries(links) };
}

/** A flow owns its dependency fixtures. Both writes and subsequent reads go through HTTP. */
export async function startContractStubs(
  contracts: StubContracts,
  flow: SuiteFlow,
) {
  const byService = new Map<
    string,
    {
      steps: SuiteStep[];
      resources: Map<string, StoredResource>;
      operations: readonly StubOperation[];
    }
  >();
  for (const [id, operations] of contracts) {
    const steps = flow.steps.filter(({ serviceId }) => serviceId === id);
    if (steps.length)
      byService.set(id, { steps, resources: new Map(), operations });
  }
  const server = byService.size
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
          const stub = id && byService.get(id);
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
              representation(
                detail.contract.responses?.['200'],
                resource,
                resources,
              ),
              'application/hal+json',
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
          const location = field(
            field(field(response, 'headers'), 'Location'),
            'x-evidence-uri-template',
          );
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
            representation(response, resource, resources),
            'application/hal+json',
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
    address(serviceId: string, pathname: string, search: string) {
      const address = server?.address() as AddressInfo | undefined;
      if (!address || !byService.has(serviceId))
        throw new Error(`Missing HTTP stub for ${serviceId}`);
      return new URL(
        `http://127.0.0.1:${address.port}/${serviceId}${pathname}${search}`,
      );
    },
    async close() {
      if (!server) return;
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
