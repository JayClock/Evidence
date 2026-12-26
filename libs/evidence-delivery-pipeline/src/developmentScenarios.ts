import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import {
  domainSeedResourceId,
  expandPath,
  openApiResponseDigests,
  validateAcceptancePlan,
  type AcceptancePlan,
  type AcceptancePlanFlow,
  type AcceptanceObligation,
  type AcceptancePlanStep,
} from '@evidence/acceptance-compiler';
import { implementationOccurrenceKey } from '@evidence/acceptance-compiler/implementation';
import {
  HAL_MEDIA_TYPE,
  pointerTarget,
  rejectionBodyOf,
  type DeliveryContract,
} from '@evidence/api/delivery';
import { readResponsePath } from '@evidence/fulfillment';
import {
  digestBytes,
  equalJsonData,
  escapeJsonPointerSegment,
  isRecord,
  prettyCanonicalJson,
} from '@evidence/schema';
import {
  PROBLEM_CONTRACTS,
  PROBLEM_MEDIA_TYPE,
} from '@evidence/delivery-contracts';
import { forbiddenHeader } from './developmentReplayCore.js';

type Step = AcceptancePlanStep;
type Origin = Step['provenance'];
type Values = Record<string, unknown>;
type Headers = Record<string, string>;
type Variables = Map<string, unknown>;
type Operation = NonNullable<DeliveryContract['paths'][string]['get']>;

interface Exchange {
  operationId: string;
  roleRef: string;
  actorSlot: 'primary' | 'foreign';
  omitAuth?: true;
  request: { method: string; path: string; headers: Headers; body?: unknown };
  response: { status: number; headers: Headers; body?: unknown };
}

interface ScenarioStep extends Exchange {
  occurrenceId: string;
  asOf: string;
  dependencies: string[];
  idempotencyHeader?: string;
  captures: Values;
  obligationRefs: string[];
  ruleRefs: string[];
  origin: Origin;
  exampleRef?: string;
  responseSchemaRef?: string;
  initial?: Exchange;
  readbacks?: Exchange[];
}

export interface DevelopmentScenarios {
  kind: 'DevelopmentScenarios';
  source: AcceptancePlan['source'];
  data: {
    flows: {
      flowId: string;
      dependsOnFlows: string[];
      seeds: AcceptancePlanFlow['domainSeeds'];
      steps: ScenarioStep[];
    }[];
    unsupported: {
      flowId: string;
      occurrenceId: string;
      reason: string;
      origin: Origin;
    }[];
  };
}

// A gap has a valid plan but no complete fixed exchange. Malformed inputs and
// contract failures must escape projection, even on derived flows.
class Unsupported extends Error {}

function record(value: unknown, label: string): Values {
  if (!isRecord(value)) throw new Error(`Missing or invalid ${label}`);
  return value;
}

function resolve(contract: DeliveryContract, value: unknown): Values {
  const object = record(value, 'OpenAPI object');
  return typeof object.$ref === 'string'
    ? record(pointerTarget(contract, object.$ref), object.$ref)
    : object;
}

function operationFor(contract: DeliveryContract, step: Step): Operation {
  const { method, path, operationId } = step.route;
  const item = contract.paths[path];
  const operation = step.expectedAllow
    ? Object.values(item).find((op) => op.operationId === operationId)
    : item[method.toLowerCase() as Lowercase<typeof method>];
  if (!operation || operation.operationId !== operationId)
    throw new Error(`Inconsistent OpenAPI operation ${operationId}`);
  return operation;
}

/** Compile once per schema, with document-local component references only. */
function validator(contract: DeliveryContract): Validate {
  const ajv = new Ajv2020({
    strict: false,
    ownProperties: true,
    logger: false,
  });
  addFormats.default(ajv);
  const compiled = new Map<string, ValidateFunction>();
  const byObject = new WeakMap<object, ValidateFunction>();
  return (schema: unknown, value: unknown, label: string) => {
    const object = record(schema, `${label} schema`);
    let validate = byObject.get(object);
    if (!validate) {
      // Published JSON duplicates component references and protocol headers
      // across operations. Keep a single compiled validator per definition.
      const key = JSON.stringify(object);
      validate = compiled.get(key);
      if (!validate) {
        validate = ajv.compile({
          components: contract.components,
          allOf: [object],
        });
        compiled.set(key, validate);
      }
      byObject.set(object, validate);
    }
    if (!validate(value))
      throw new Error(
        `${label} violates OpenAPI: ${ajv.errorsText(validate.errors)}`,
      );
  };
}

type Validate = (schema: unknown, value: unknown, label: string) => void;

function bindPath(template: string, path: string, variables: Variables) {
  const parts = path.split('?')[0].split('/');
  const pattern = template.split('/');
  if (pattern.length !== parts.length) throw new Error('Wrong navigation path');
  pattern.forEach((segment, index) => {
    const name = /^\{([^{}]+)\}$/.exec(segment)?.[1];
    if (!name) {
      if (segment !== parts[index]) throw new Error('Wrong navigation path');
      return;
    }
    const value = decodeURIComponent(parts[index]);
    if (
      !value ||
      value === '.' ||
      value === '..' ||
      (variables.has(name) && String(variables.get(name)) !== value)
    )
      throw new Error(`Wrong navigation parameter ${name}`);
    variables.set(name, value);
  });
}

function navigate(
  step: Step,
  previous: Map<string, ScenarioStep>,
  variables: Variables,
) {
  const nav = step.navigation;
  if (nav.kind === 'entry') return expandPath(nav.path, variables);
  const source = previous.get(nav.fromStepRef)!.response;
  if (nav.kind === 'follow-location') {
    if (!source.headers.Location) throw new Error('Missing Location');
    return source.headers.Location;
  }
  const links = record(record(source.body, 'HAL response')._links, 'HAL links');
  const rel = links[nav.rel];
  const options = (Array.isArray(rel) ? rel : [rel]).filter(
    (link) => isRecord(link) && (!nav.name || link.name === nav.name),
  );
  if (options.length !== 1 || typeof options[0].href !== 'string')
    throw new Unsupported(`Cannot resolve HAL relation ${nav.rel}`);
  return options[0].href as string;
}

function requestFor(
  contract: DeliveryContract,
  operation: Operation,
  step: Step,
  path: string,
  variables: Variables,
  previous: Map<string, ScenarioStep>,
  validate: Validate,
): Exchange['request'] {
  const { method, idempotencyHeader } = step.route;
  const headers: Headers = {};
  const request: Exchange['request'] = { method, path, headers };
  if (path.includes('?')) {
    const params = new URLSearchParams(path.slice(path.indexOf('?') + 1));
    for (const [key, value] of params) {
      if (credentialField.test(key.replace(/[-_]/g, '')))
        throw new Error('Credential query parameters cannot be published');
      assertPortable(value);
    }
  }
  if (idempotencyHeader) {
    if (
      forbiddenHeader.test(idempotencyHeader.name) ||
      /^x-evidence-/i.test(idempotencyHeader.name)
    )
      throw new Error('Unsafe idempotency header');
    headers[idempotencyHeader.name] = `scenario-${previous.size + 1}`;
  }
  if (step.ifMatchFrom) {
    const etag = previous.get(step.ifMatchFrom)?.response.headers.ETag;
    if (!etag) throw new Error('Missing prerequisite ETag');
    headers['If-Match'] = step.staleIfMatch ? '"stale"' : etag;
  }
  if (step.expectedAllow) return request;
  if (operation.requestBody) {
    const { content } = resolve(contract, operation.requestBody);
    const media = record(
      record(content, 'request content')['application/json'],
      'JSON request',
    );
    headers['Content-Type'] = 'application/json';
    request.body = step.inputs;
    if (step.status < 400) validate(media.schema, request.body, 'request body');
    const error = step.assertions['$.code'];
    if (
      error === 'input.forbiddenField' &&
      step.assertions['$.errors[0].pointer']
    ) {
      const pointer = step.assertions['$.errors[0].pointer'];
      if (
        !Object.keys(step.inputs).some(
          (key) => `/${escapeJsonPointerSegment(key)}` === pointer,
        )
      )
        throw new Error('Forbidden field is absent from the declared request');
    }
  } else if (
    (method !== 'GET' && method !== 'DELETE') ||
    Object.keys(step.inputs).length
  ) {
    throw new Error('Request body absent in OpenAPI');
  }
  if (step.status >= 400) return request;
  const query = new URLSearchParams(path.split('?')[1]);
  for (const raw of operation.parameters ?? []) {
    const parameter = resolve(contract, raw);
    const name = String(parameter.name);
    let value: unknown;
    if (parameter.in === 'query') {
      if (query.getAll(name).length > 1)
        throw new Error(`Repeated query parameter ${name}`);
      value = query.get(name) ?? undefined;
      query.delete(name);
      if (
        typeof value === 'string' &&
        isRecord(parameter.schema) &&
        parameter.schema.type === 'integer'
      )
        value = /^\d+$/.test(value) ? Number(value) : NaN;
    } else if (parameter.in === 'path') value = variables.get(name);
    else if (parameter.in === 'header') value = headers[name];
    if (value === undefined && !parameter.required) continue;
    validate(parameter.schema, value, `request parameter ${name}`);
  }
  if (query.size) throw new Error('Undeclared query parameter');
  return request;
}

function problem(step: Step, path: string): Values {
  const { assertions, status } = step;
  const result = rejectionBodyOf(assertions, status, path);
  if (!result) {
    if (assertions['$.code'] === undefined)
      throw new Unsupported('No complete Problem Details contract');
    throw new Error('Invalid Problem Details assertions');
  }
  assertPortable(result);
  const policy = PROBLEM_CONTRACTS[result.code];
  if (
    'status' in policy
      ? policy.status !== status
      : !policy.allowedStatuses.some((s) => s === status)
  )
    throw new Error(`Inconsistent status for ${result.code}`);
  return result;
}

interface Resource {
  entityRef: string | undefined;
  values: Values;
  variables: Variables;
  self: string;
}

/** Only use presentation metadata shared by all examples of this operation.
 * No example's fields, status, role or identity can supply a missing fact. */
function linkTemplates(contract: DeliveryContract, media: Values): Values {
  const links: Values = {};
  const examples = isRecord(media.examples)
    ? Object.values(media.examples)
    : [];
  for (const example of examples.length
    ? examples
    : [{ value: media.example }]) {
    const { value } = resolve(contract, example);
    if (!isRecord(value) || !isRecord(value._links)) continue;
    assertPortable(value._links);
    for (const [rel, template] of Object.entries(value._links)) {
      if (Object.hasOwn(links, rel) && !equalJsonData(links[rel], template))
        throw new Unsupported(`Ambiguous HAL template for ${rel}`);
      links[rel] = template;
    }
  }
  return links;
}

function halLinks(
  step: Step,
  templates: Values,
  self: string,
  variables: Variables,
  bindings: Map<string, Variables>,
): Values {
  const links: Values = { self: { href: self } };
  for (const rel of new Set([
    'start',
    'curies',
    'service-desc',
    ...step.requiredLinkRels,
  ])) {
    if (rel === 'self') continue;
    const raw = templates[rel];
    if (!raw && !step.requiredLinkRels.includes(rel)) continue;
    if (!raw) throw new Unsupported(`No published template for ${rel}`);
    const bind = (value: unknown) => {
      const {
        href,
        templated: _templated,
        ...attributes
      } = record(value, 'HAL template');
      if (typeof href !== 'string')
        throw new Error(`Invalid HAL template for ${rel}`);
      if (rel === 'curies') return value;
      if (!href.startsWith('/') || href.startsWith('//') || href.includes('\\'))
        throw new Error(`External HAL target for ${rel}`);
      const names = [...href.matchAll(/\{([^{}]+)\}/g)].map(
        (match) => match[1],
      );
      if (rel === 'ev:subject' || rel === 'ev:party') {
        const targets = new Set<string>();
        for (const ref of step.dependencies) {
          const parent = bindings.get(ref);
          if (parent && names.every((key) => parent.has(key)))
            targets.add(expandPath(href, parent));
        }
        if (targets.size)
          return [...targets].map((href) => ({ ...attributes, href }));
      }
      // The same capability can have several provider routes. A flow binds
      // only the selected provider's instance, never the other alternatives.
      if (names.some((key) => !variables.has(key))) return [];
      return { ...attributes, href: expandPath(href, variables) };
    };
    const targets = Array.isArray(raw) ? raw.flatMap(bind) : bind(raw);
    if (Array.isArray(targets) && targets.length === 0)
      throw new Unsupported(`No bound target for ${rel}`);
    links[rel] = targets;
  }
  for (const rel of step.forbiddenLinkRels ?? []) {
    if (step.requiredLinkRels.includes(rel))
      throw new Error(`Contradictory relation ${rel}`);
    delete links[rel];
  }
  return links;
}

function selectFields(values: Values, schema: Values): Values {
  const { properties } = schema;
  if (!isRecord(properties) || schema.additionalProperties !== false)
    return values;
  return Object.fromEntries(
    Object.entries(values).filter(([key]) => Object.hasOwn(properties, key)),
  );
}

function collection(
  contract: DeliveryContract,
  plan: AcceptancePlan,
  path: string,
  schema: Values,
  links: Values,
  items: Resource[],
) {
  if (!items.length)
    throw new Unsupported('No compiled resources for this collection');
  const embedded = record(
    record(schema.properties, 'collection properties')._embedded,
    'embedded schema',
  );
  const entries = Object.entries(
    record(embedded.properties, 'embedded relations'),
  );
  if (entries.length !== 1)
    throw new Unsupported('Ambiguous collection relation');
  const [[rel, array]] = entries;
  const summary = resolve(contract, record(array, 'embedded items').items);
  const [base, query] = path.split('?');
  const params = new URLSearchParams(query);
  const { style, defaultPageSize } = plan.data.routePolicy.pagination;
  const limit = Number(params.get('limit') ?? defaultPageSize);
  const total = items.length;
  const page: Values = {};
  if (style === 'none') page.total = total;
  else {
    items.sort((a, b) =>
      String(a.values.id) < String(b.values.id)
        ? -1
        : String(a.values.id) > String(b.values.id)
          ? 1
          : 0,
    );
    const at = (value?: number | string) => ({
      href: `${base}?${value === undefined ? '' : `${style}=${value}&`}limit=${limit}`,
    });
    links.search = { href: `${base}{?${style},limit}`, templated: true };
    if (style === 'offset') {
      const offset = Number(params.get('offset') ?? 0);
      Object.assign(page, { offset, limit, total });
      links.first = at(0);
      links.last = at(Math.max(0, Math.ceil(total / limit) - 1) * limit);
      if (offset > 0) links.prev = at(Math.max(0, offset - limit));
      if (offset + limit < total) links.next = at(offset + limit);
      items = items.slice(offset, offset + limit);
    } else {
      const token = (item: Resource) =>
        Buffer.from(String(item.values.id)).toString('base64url');
      const cursor = params.get('cursor');
      const start = cursor
        ? 1 + items.findIndex((item) => token(item) === cursor)
        : 0;
      if (cursor && !start)
        throw new Unsupported('No matching cursor in scenario');
      items = items.slice(start, start + limit);
      links.first = at();
      const next = start + limit < total ? token(items.at(-1)!) : null;
      page.nextCursor = next;
      if (next) links.next = at(next);
    }
  }
  return {
    ...page,
    _links: links,
    _embedded: {
      [rel]: items.map(({ values, self }) => ({
        ...selectFields(values, summary),
        _links: { self: { href: self } },
      })),
    },
  };
}

interface FlowState {
  resources: Map<string, Resource>;
  bindings: Map<string, Variables>;
}

interface Projection {
  plan: AcceptancePlan;
  contract: DeliveryContract;
  templates: WeakMap<object, Values>;
}

/** Resolve a concrete item or page using only this flow's facts and captures.
 * A read through an alternate route may expose fewer fields than its item. */
function representationFor(
  { plan, contract, templates }: Projection,
  { resources, bindings }: FlowState,
  step: Step,
  operation: Operation,
  status: number,
  path: string,
  variables: Variables,
): { body: Values; readback?: string; location?: string } {
  const { route, exampleRef } = step;
  const response = resolve(contract, operation.responses?.[status]);
  const media = record(
    record(response.content, 'response content')[HAL_MEDIA_TYPE],
    'HAL response',
  );
  const schema = resolve(contract, media.schema);
  if (!templates.has(media))
    templates.set(media, linkTemplates(contract, media));
  const links = templates.get(media)!;
  const fact = exampleRef ? plan.data.examples[exampleRef].value : undefined;
  if (route.path === '/')
    return {
      body: { _links: halLinks(step, links, '/', variables, bindings) },
    };

  const list = isRecord(schema.properties) && schema.properties._embedded;
  let resource = resources.get(path);
  if (list || (!resource && !fact && route.method === 'GET')) {
    const keys = Object.keys(step.parameters);
    const candidates = [...resources.values()].filter(
      (item) =>
        item.entityRef === route.entityRef &&
        keys.every((key) => item.variables.get(key) === variables.get(key)),
    );
    if (list) {
      const pageLinks = halLinks(step, links, path, variables, bindings);
      return {
        body: collection(contract, plan, path, schema, pageLinks, candidates),
      };
    }
    if (candidates.length === 1) resource = candidates[0];
  }
  const values =
    fact ?? (route.method === 'GET' ? resource?.values : undefined);
  if (!values)
    throw new Unsupported('No complete compiled response for this occurrence');
  // A delegated prerequisite can bring a different contractId. A read retains
  // its own resource's lineage when binding links.
  if (resource && route.method === 'GET') {
    for (const [name, value] of resource.variables)
      if (!route.path.includes(`{${name}}`)) variables.set(name, value);
  }
  for (const [name, entity] of Object.entries(route.parameterEntityRefs)) {
    if (entity !== route.entityRef || values.id === undefined) continue;
    if (
      route.path.includes(`{${name}}`) &&
      String(variables.get(name)) !== String(values.id)
    )
      throw new Error(`Response identity contradicts ${name}`);
    variables.set(name, values.id);
  }
  const self = expandPath(route.itemPath, variables);
  if (route.method === 'POST' && resources.has(self))
    throw new Error('Duplicate resource identity');
  const changed =
    route.method !== 'GET' ||
    (resource && fact && !equalJsonData(resource.values, fact));
  if (fact)
    resources.set(self, {
      entityRef: route.entityRef,
      self,
      values,
      variables,
    });
  const fields = fact ? values : selectFields(values, schema);
  const body = {
    ...fields,
    _links: halLinks(step, links, self, variables, bindings),
  };
  return {
    body,
    ...(changed && { readback: self }),
    ...((step.requiresLocation || status === 201) && { location: self }),
  };
}

function responseFor(
  operation: Operation,
  status: number,
  body: Values | undefined,
  headers: Headers,
  validate: Validate,
  vary: string[],
): Exchange['response'] {
  const spec = operation.responses?.[status];
  if (!spec || '$ref' in spec)
    throw new Error(`Missing OpenAPI response ${status}`);
  if (spec.content) {
    const type = status >= 400 ? PROBLEM_MEDIA_TYPE : HAL_MEDIA_TYPE;
    headers['Content-Type'] = type;
    validate(spec.content[type]?.schema, body, `response ${status}`);
  } else if (body !== undefined)
    throw new Error(`Unexpected body for ${status}`);
  for (const [name, raw] of Object.entries(spec.headers ?? {})) {
    const header = record(raw, `OpenAPI header ${name}`);
    if ('$ref' in header) throw new Error(`Unresolved response header ${name}`);
    if (!header.required && !headers[name]) continue;
    const schema = record(header.schema, `header ${name}`);
    if (name === 'ETag')
      headers[name] ??= `"${digestBytes(prettyCanonicalJson(body ?? null))}"`;
    else if (name === 'Vary')
      headers[name] =
        typeof schema.example === 'string' ? schema.example : vary.join(', ');
    else if (typeof schema.const === 'string') headers[name] = schema.const;
    if (!headers[name]) throw new Error(`Missing response header ${name}`);
    validate(schema, headers[name], `response header ${name}`);
  }
  return { status, headers, ...(body !== undefined && { body }) };
}

function unsupportedReason(step: Step) {
  if (step.raceCount) return 'Concurrent requests require a live service';
  if (step.asyncPoll || step.status === 202)
    return 'Asynchronous polling requires a live service';
  return undefined;
}

// Keep the wire document independent of auth configuration and local files.
// Fail closed instead of serializing a redacted payload that no longer matches.
const credentialField =
  /^(?:authorization|proxyauthorization|apikey|password|passwd|secret|clientsecret|privatekey|credentials?|cookie|setcookie|(?:access|refresh|session|id|bearer)?token)$/i;
const privateValue =
  /^(?:bearer\s+\S+|basic\s+[a-z\d+/]+=*|-----BEGIN [^\n]*PRIVATE KEY-----|file:\/\/|[a-z]:[\\/]|\\\\|\/(?:Users|home|tmp|private|var|opt|etc)\/)|https?:\/\/[^/\s]+:[^/\s]+@/i;

function assertPortable(value: unknown): void {
  if (typeof value === 'string') {
    if (privateValue.test(value))
      throw new Error('Unsafe development data: credential or local file path');
  } else if (Array.isArray(value)) {
    for (const item of value) assertPortable(item);
  } else if (isRecord(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (credentialField.test(key.replace(/[-_]/g, '')))
        throw new Error('Unsafe development data: credential field');
      assertPortable(item);
    }
  }
}

/** Each acceptance flow already includes its executable prefix. A parent flow
 * may contain later successes which a derived rejection must never execute. */
export function projectDevelopmentScenarios(
  contract: DeliveryContract,
  plan: AcceptancePlan,
): DevelopmentScenarios {
  validateAcceptancePlan(plan);
  if (
    !equalJsonData(
      plan.data.openApiResponses,
      openApiResponseDigests(contract, plan.data.flows),
    )
  )
    throw new Error(
      'Acceptance plan and OpenAPI response bindings differ. Re-export the workspace.',
    );
  const validate = validator(contract);
  const obligations = new Map<string, AcceptanceObligation[]>();
  for (const obligation of plan.data.obligations) {
    const key = implementationOccurrenceKey(obligation);
    const group = obligations.get(key) ?? [];
    group.push(obligation);
    obligations.set(key, group);
  }
  const occurrences = new Map<string, Step>();
  const portableFacts = new Set<string>();
  const projection: Projection = { contract, plan, templates: new WeakMap() };
  const data: DevelopmentScenarios['data'] = { flows: [], unsupported: [] };
  const vary = plan.data.routePolicy.cache.vary;
  for (const flow of plan.data.flows) {
    const flowId = flow.id;
    for (const step of flow.steps) {
      occurrences.set(
        implementationOccurrenceKey({
          flowId,
          occurrenceId: step.occurrenceId,
        }),
        step,
      );
    }
    const previous = new Map<string, ScenarioStep>();
    const bindings = new Map<string, Variables>();
    const captures = new Map<string, unknown>();
    const resources = new Map<string, Resource>();
    const state = { resources, bindings };
    // A domain prerequisite can create the resource before its seed preflight.
    // In that case the seed describes the read, not an existing resource.
    for (const seed of flow.domainSeeds) {
      assertPortable(seed.values);
      for (const [name, path] of Object.entries(seed.captures)) {
        const value =
          path === '$.id'
            ? domainSeedResourceId(seed.ref, seed.values)
            : readResponsePath(seed.values, path);
        if (value === undefined)
          throw new Error(`Missing seed capture ${name}`);
        captures.set(name, value);
      }
      const preflight = occurrences.get(
        implementationOccurrenceKey({ flowId, occurrenceId: seed.ref }),
      );
      if (seed.path && !preflight)
        resources.set(seed.path, {
          entityRef: seed.entityRef,
          values: seed.values,
          self: seed.path,
          variables: new Map(),
        });
    }
    for (const step of flow.steps) {
      const { occurrenceId, route, provenance: origin } = step;
      try {
        // Two-request probes explicitly reference the source call. Never look
        // up an example by operation, even when the URL happens to be unique.
        const probe = step.conditionalGet || step.idempotencyMode;
        const source =
          probe && flow.derivation
            ? occurrences.get(
                implementationOccurrenceKey({
                  flowId: flow.derivation.sourceFlowId,
                  occurrenceId: flow.derivation.sourceStepRef,
                }),
              )
            : undefined;
        if (probe && !source)
          throw new Error('Missing probe source occurrence');
        const status = step.conditionalGet
          ? 200
          : (step.idempotencyInitialStatus ?? step.status);
        const representation =
          source &&
          (step.idempotencyMode ||
            source.route.operationId === route.operationId)
            ? source
            : step;
        const { exampleRef } = representation;
        assertPortable(step.inputs);
        if (step.idempotencyConflictInputs)
          assertPortable(step.idempotencyConflictInputs);
        if (exampleRef && !portableFacts.has(exampleRef)) {
          assertPortable(plan.data.examples[exampleRef].value);
          portableFacts.add(exampleRef);
        }
        const reason =
          unsupportedReason(step) ?? unsupportedReason(representation);
        if (reason) throw new Unsupported(reason);
        const operation = operationFor(contract, step);
        const variables: Variables = new Map();
        for (const ref of step.dependencies)
          for (const [name, value] of bindings.get(ref) ?? [])
            variables.set(name, value);
        for (const [name, capture] of Object.entries(step.parameters))
          variables.set(name, captures.get(capture));
        const path = navigate(step, previous, variables);
        bindPath(route.path, path, variables);
        let request = requestFor(
          contract,
          operation,
          representation,
          path,
          variables,
          previous,
          validate,
        );
        const headers: Headers = {};
        let body: Values | undefined;
        let self: string | undefined;
        if (status >= 400) {
          body = problem(step, path);
          if (step.expectedAllow) headers.Allow = step.expectedAllow.join(', ');
        } else if (status === 204) {
          if (route.method === 'DELETE') resources.delete(path);
        } else {
          const item = representationFor(
            projection,
            state,
            representation,
            operation,
            status,
            path,
            variables,
          );
          body = item.body;
          self = item.readback;
          if (item.location) headers.Location = item.location;
        }
        if (step.stepKind === 'domain_write' && status < 300)
          headers.ETag = `"${digestBytes(occurrenceId)}"`;
        let response = responseFor(
          operation,
          status,
          body,
          headers,
          validate,
          vary,
        );
        const identity = {
          roleRef: step.actingRoleRef,
          actorSlot: step.actorSlot ?? 'primary',
          ...(step.omitAuth && { omitAuth: step.omitAuth }),
        };
        const initial = probe
          ? { ...identity, operationId: route.operationId, request, response }
          : undefined;
        if (step.conditionalGet) {
          if (!headers.ETag) throw new Error('Conditional request has no ETag');
          request = {
            ...request,
            headers: { ...request.headers, 'If-None-Match': headers.ETag },
          };
          response = responseFor(
            operation,
            step.status,
            undefined,
            { ETag: headers.ETag },
            validate,
            vary,
          );
        } else if (step.idempotencyMode === 'conflict') {
          request = { ...request, body: step.idempotencyConflictInputs };
          response = responseFor(
            operation,
            step.status,
            problem(step, path),
            {},
            validate,
            vary,
          );
        }
        for (const [key, expected] of Object.entries(step.assertions))
          if (!equalJsonData(expected, readResponsePath(response.body, key)))
            throw new Error(`Response contradicts assertion ${key}`);
        const stepCaptures: Values = {};
        for (const [key, pointer] of Object.entries(step.captures)) {
          const value = readResponsePath(body, pointer);
          if (value === undefined)
            throw new Error(`Missing response capture ${pointer}`);
          captures.set(key, value);
          stepCaptures[key] = value;
        }
        if (
          step.ifMatchFrom &&
          status < 300 &&
          response.headers.ETag === request.headers['If-Match']
        )
          throw new Error('Write did not advance its prerequisite ETag');
        const checks = obligations.get(
          implementationOccurrenceKey({ flowId, occurrenceId }),
        );
        if (!checks)
          throw new Error(`Missing obligations for ${flowId}#${occurrenceId}`);
        const rules = new Set<string>();
        for (const check of checks)
          if (check.origin.ruleRef) rules.add(check.origin.ruleRef);
        for (const field of Object.values(step.fields ?? {}))
          if (field.ruleRef) rules.add(field.ruleRef);
        if (typeof body?.failedRuleRef === 'string')
          rules.add(body.failedRuleRef);
        const projected: ScenarioStep = {
          ...identity,
          occurrenceId,
          operationId: route.operationId,
          asOf: step.asOf,
          dependencies: step.dependencies,
          request,
          response,
          captures: stepCaptures,
          ruleRefs: [...rules],
          origin,
          obligationRefs: checks.map(({ obligationId }) => obligationId),
          ...(initial && { initial }),
          ...(route.idempotencyHeader && {
            idempotencyHeader: route.idempotencyHeader.name,
          }),
          ...(exampleRef && { exampleRef }),
          ...(step.responseSchemaRef && {
            responseSchemaRef: step.responseSchemaRef,
          }),
        };
        const read = self && contract.paths[route.itemPath]?.get;
        if (self && read && read.operationId) {
          projected.readbacks = [
            {
              ...identity,
              operationId: read.operationId,
              request: { method: 'GET', path: self, headers: {} },
              response: responseFor(read, 200, body, {}, validate, vary),
            },
          ];
        }
        previous.set(occurrenceId, projected);
        bindings.set(occurrenceId, variables);
      } catch (error) {
        if (!(error instanceof Unsupported))
          throw new Error(
            `${flowId}/${occurrenceId}: ${error instanceof Error ? error.message : error}`,
            { cause: error },
          );
        data.unsupported.push({
          flowId,
          occurrenceId,
          reason: error.message,
          origin,
        });
        break;
      }
    }
    if (previous.size === flow.steps.length)
      data.flows.push({
        flowId,
        dependsOnFlows: flow.dependsOnFlows,
        seeds: flow.domainSeeds,
        steps: [...previous.values()],
      });
  }
  assertPortable(plan.source);
  return { kind: 'DevelopmentScenarios', source: plan.source, data };
}
