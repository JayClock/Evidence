import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  type RouteConfig,
  type ZodMediaTypeObject,
  type ZodRequestBody,
} from '@asteasolutions/zod-to-openapi';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type {
  ComponentsObject,
  ExampleObject,
  HeaderObject,
  OpenAPIObject,
  OperationObject,
  ParameterObject,
  ResponseObject,
} from 'openapi3-ts/oas31';

import {
  bindStoryFlowsToRoutes,
  storyRefsByRoute,
  type RouteStoryRef,
} from '../delivery/storyBinding.js';
import { rejectionBodyOf } from './rejectionExample.js';
import type {
  DeliveryExample,
  DeliveryRoute,
  DeliveryRouteMethod,
} from '../delivery/routes.js';
import { componentName } from '../delivery/schemaName.js';
import type { DeliveryService } from '../delivery/topology.js';
import {
  buildOpenApiTagMetadata,
  type OpenApiTagGroup,
  type OpenApiTagObject,
} from './tagGroups.js';
import { weaveHypermedia } from '../http/hateoasWeaver.js';
import {
  halSelf,
  HYPERMEDIA_MEDIA_TYPES,
  renderHypermedia,
  type HypermediaFormat,
  type HypermediaGraph,
} from '../http/hypermedia.js';
import {
  collectionRelOf,
  registerSchemas,
  requestSchema,
} from './contractSchemas.js';

const methods = { GET: 'get', POST: 'post' } as const satisfies Record<
  DeliveryRouteMethod,
  RouteConfig['method']
>;
export const methodOf = (method: DeliveryRouteMethod) => methods[method];

type ContractPaths = Record<
  string,
  Partial<
    Record<
      ReturnType<typeof methodOf>,
      OperationObject & { 'x-evidence-stories'?: readonly RouteStoryRef[] }
    >
  >
>;

export interface DeliveryContract extends OpenAPIObject {
  openapi: '3.1.0';
  tags?: OpenApiTagObject[];
  'x-tagGroups'?: readonly OpenApiTagGroup[];
  info: { title: string; version: string; description: string };
  'x-evidence-model': string;
  'x-evidence-model-version': string;
  'x-evidence-hypermedia-format': HypermediaFormat;
  'x-evidence-service'?: string;
  'x-evidence-delivery-state'?: 'partial' | 'complete';
  'x-evidence-excluded-contexts'?: readonly string[];
  paths: ContractPaths;
  components: Required<Pick<ComponentsObject, 'schemas' | 'examples'>>;
  'x-evidence-services': readonly Pick<
    DeliveryService,
    'id' | 'kind' | 'contextRef' | 'routePrefixes' | 'routes'
  >[];
}

type RouteExtensions = {
  'x-evidence-stories'?: readonly RouteStoryRef[];
  'x-evidence-purpose': DeliveryRoute['purpose'];
  'x-evidence-breach-branch'?: NonNullable<DeliveryRoute['breachBranch']>;
  'x-evidence-context': string;
  'x-evidence-entity': string;
  'x-evidence-service': string;
  'x-evidence-allowed-party-roles': readonly string[];
  'x-evidence-allowed-callback-roles'?: readonly string[];
  'x-evidence-exposure': DeliveryRoute['exposure'];
  'x-evidence-contract'?: string;
  'x-evidence-fulfillment-request'?: string;
  'x-evidence-fulfillment-requests'?: readonly string[];
  'x-evidence-fulfillment-confirmation'?: string;
  'x-evidence-derived': { name: string; ruleRef: string | null }[];
  'x-evidence-stamped': string[];
};

type HypermediaContent = ZodMediaTypeObject & {
  'x-evidence-link-templates'?: ReturnType<typeof renderHypermedia>['_links'];
  'x-evidence-action-templates'?: ReturnType<
    typeof renderHypermedia
  >['_templates'];
  'x-evidence-conditional-templates'?: Record<
    string,
    DeliveryRoute['breachBranch']
  >;
};

type ResponseConfig = Pick<ResponseObject, 'description' | 'headers'> & {
  content?: Record<string, HypermediaContent>;
};

const exampleKey = (route: DeliveryRoute, label: string, position: number) =>
  `${componentName(route.namingId)}_${componentName(label)}_${position + 1}`;

type ExampleValue = DeliveryRoute['examples'][number]['value'];

const exampleEntries = (
  route: DeliveryRoute,
  project: (example: DeliveryExample) => unknown,
  matches: (example: DeliveryExample) => boolean = () => true,
): [string, ExampleObject][] => {
  const entries: [string, ExampleObject][] = [];
  for (const [index, example] of route.examples.entries()) {
    if (!matches(example)) continue;
    const value = project(example);
    entries.push([
      exampleKey(route, example.label, index),
      {
        summary: example.label,
        ...(example.description === undefined
          ? {}
          : { description: example.description }),
        ...(value === undefined
          ? { 'x-evidence-assertions': example.expect ?? {} }
          : { value }),
      },
    ]);
  }
  return entries;
};

const requestValue = (
  route: DeliveryRoute,
  example: DeliveryExample,
): ExampleValue =>
  example.inputs ??
  Object.fromEntries(
    route.fields
      .filter(({ name }) => Object.hasOwn(example.value, name))
      .map(({ name }) => [name, example.value[name]]),
  );

export const examplesForSchemas = (
  routes: readonly DeliveryRoute[],
): Record<string, ExampleObject> =>
  Object.fromEntries(
    routes.flatMap((route) =>
      route.id === `route.read.${route.entityRef}`
        ? exampleEntries(
            route,
            ({ value }) => ({
              ...value,
              _links: halSelf(route.itemPath),
            }),
            (example) => example.expectedStatus < 400,
          )
        : [],
    ),
  );

const pathParameters = (route: DeliveryRoute): ParameterObject[] =>
  Array.from(route.path.matchAll(/\{[^{}]+\}/g), ([token]) => ({
    name: token.slice(1, -1),
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));

const requestBody = (route: DeliveryRoute): ZodRequestBody => ({
  required: true,
  content: {
    'application/json': {
      schema: requestSchema(route),
      ...(route.examples.length === 0
        ? {}
        : {
            examples: Object.fromEntries(
              exampleEntries(route, (example) => requestValue(route, example)),
            ),
          }),
    },
  },
});

const responseValue = (
  route: DeliveryRoute,
  value: ExampleValue,
  hypermedia: ReturnType<typeof renderHypermedia>,
): ExampleValue =>
  route.responseShape === 'collection'
    ? {
        ...hypermedia,
        _embedded: {
          [collectionRelOf(route)]: [
            {
              ...value,
              _links: halSelf(route.itemPath),
            },
          ],
        },
        total: 1,
      }
    : { ...value, ...hypermedia };

/** The same named request and HAL response bodies published in the OpenAPI operation. */
export const reviewExamplesOf = (
  route: DeliveryRoute,
  hypermedia: HypermediaGraph,
  format: HypermediaFormat = 'hal',
) => {
  if (route.examples.length === 0) return [];
  const hal = renderHypermedia(hypermedia, route.id, {
    format,
    selfHref:
      route.responseShape === 'collection' ? route.path : route.itemPath,
  });
  return route.examples.map((example) => ({
    ...example,
    ...(route.method === 'POST'
      ? { requestBody: requestValue(route, example) }
      : {}),
    responseBody:
      example.expectedStatus >= 400
        ? rejectionBodyOf(example.expect)
        : responseValue(route, example.value, hal),
  }));
};

const locationHeader = (
  route: DeliveryRoute,
  accepted: boolean,
): HeaderObject & { 'x-evidence-uri-template': string } => ({
  ...(accepted
    ? { description: '已受理请求的查询地址' }
    : { description: '新凭证地址' }),
  required: true,
  schema: { type: 'string', format: 'uri-reference' },
  'x-evidence-uri-template': route.itemPath,
});

function responseContent(
  route: DeliveryRoute,
  { status, entityRef }: DeliveryRoute['responses'][number],
  responseSchema: ReturnType<typeof registerSchemas>,
  hypermedia: HypermediaGraph,
  format: HypermediaFormat,
): ResponseConfig['content'] {
  const matches = (example: DeliveryExample) =>
    example.expectedStatus === status;
  if (status >= 400) {
    const entries = exampleEntries(
      route,
      (example) => rejectionBodyOf(example.expect),
      matches,
    );
    return entries.length
      ? {
          'application/json': {
            schema: {},
            examples: Object.fromEntries(entries),
          },
        }
      : undefined;
  }
  if (status < 200 || status >= 300 || entityRef === undefined)
    return undefined;
  const hal = renderHypermedia(hypermedia, route.id, {
    format,
    selfHref:
      route.responseShape === 'collection' ? route.path : route.itemPath,
  });
  const templates = renderHypermedia(hypermedia, route.id, {
    format,
    selfHref:
      route.responseShape === 'collection' ? route.path : route.itemPath,
    includeConditionalTemplates: true,
  });
  const entries = exampleEntries(
    route,
    ({ value }) => responseValue(route, value, hal),
    matches,
  );
  return {
    [HYPERMEDIA_MEDIA_TYPES[format]]: {
      schema: responseSchema(entityRef, route.responseShape),
      ...(entries.length > 0 && { examples: Object.fromEntries(entries) }),
      'x-evidence-link-templates': templates._links,
      ...(format === 'hal-forms' && {
        'x-evidence-action-templates': templates._templates ?? {},
      }),
      // Availability metadata describes the contract, outside HAL links and HAL-FORMS templates.
      ...conditionalRelationsOf(hypermedia.affordances, route.id, format),
    },
  };
}

function conditionalRelationsOf(
  affordances: HypermediaGraph['affordances'],
  routeId: string,
  format: HypermediaFormat,
) {
  const branches = affordances.filter(
    (action) => action.sourceRouteId === routeId && action.breachBranch,
  );
  return branches.length === 0
    ? {}
    : {
        'x-evidence-conditional-templates': Object.fromEntries(
          branches.map((action) => [
            format === 'hal' ? action.rel : action.templateKey,
            action.breachBranch,
          ]),
        ),
      };
}

const operationOf = (
  route: DeliveryRoute,
  tags: string[],
  stories: readonly RouteStoryRef[],
  responseSchema: ReturnType<typeof registerSchemas>,
  hypermedia: HypermediaGraph,
  format: HypermediaFormat,
): RouteConfig &
  RouteExtensions & { responses: Record<string, ResponseConfig> } => ({
  method: methodOf(route.method),
  path: route.path,
  operationId: route.operationId,
  summary: route.summary,
  tags,
  ...(stories.length > 0 && { 'x-evidence-stories': stories }),
  'x-evidence-purpose': route.purpose,
  ...(route.breachBranch === undefined
    ? {}
    : { 'x-evidence-breach-branch': route.breachBranch }),
  'x-evidence-context': route.contextRef,
  'x-evidence-entity': route.entityRef,
  'x-evidence-service': route.serviceId,
  'x-evidence-allowed-party-roles': route.allowedPartyRoleRefs,
  ...(route.allowedCallbackRoleRefs === undefined
    ? {}
    : { 'x-evidence-allowed-callback-roles': route.allowedCallbackRoleRefs }),
  'x-evidence-exposure': route.exposure,
  ...(route.contractRef === null
    ? {}
    : { 'x-evidence-contract': route.contractRef }),
  ...(route.requestRef === null
    ? {}
    : { 'x-evidence-fulfillment-request': route.requestRef }),
  ...(route.requestRefs === undefined
    ? {}
    : { 'x-evidence-fulfillment-requests': route.requestRefs }),
  ...(route.confirmationRef === null
    ? {}
    : { 'x-evidence-fulfillment-confirmation': route.confirmationRef }),
  'x-evidence-derived': route.derived.map(({ name, ruleRef }) => ({
    name,
    ruleRef: ruleRef ?? null,
  })),
  'x-evidence-stamped': route.stamped.map(({ name }) => name),
  parameters: pathParameters(route),
  ...(route.method === 'POST' ? { request: { body: requestBody(route) } } : {}),
  responses: Object.fromEntries(
    route.responses.map((response) => {
      const { status, description } = response;
      const content = responseContent(
        route,
        response,
        responseSchema,
        hypermedia,
        format,
      );
      return [
        String(status),
        {
          description,
          ...(status === 201 || status === 202
            ? { headers: { Location: locationHeader(route, status === 202) } }
            : {}),
          ...(content && { content }),
        } satisfies ResponseConfig,
      ];
    }),
  ),
});

export const generateDeliveryContract = (
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  services: readonly DeliveryService[],
  format: HypermediaFormat = 'hal',
  hypermedia = weaveHypermedia(document, routes),
): DeliveryContract => {
  const registry = new OpenAPIRegistry();
  const responseSchema = registerSchemas(registry, routes, format);
  const { byRoute, ...navigation } = buildOpenApiTagMetadata(document, routes);
  const stories = storyRefsByRoute(
    bindStoryFlowsToRoutes(document, routes).map((flow) => ({
      ...flow,
      steps: [...flow.fixtures, ...flow.steps],
    })),
    (step) => step.route?.id ?? null,
  );
  for (const route of routes)
    registry.registerPath(
      operationOf(
        route,
        byRoute.get(route.id)!,
        stories.get(route.id) ?? [],
        responseSchema,
        hypermedia,
        format,
      ),
    );

  const info = {
    title: document.manifest.name,
    version: document.manifest.version,
    description: [
      '由履约模型直接投影的契约：业务上下文路径对应只可创建和读取的凭证，领域上下文路径对应持久化主体与标的物聚合资源。',
      '派生值由服务端计算，业务时间由服务端打点，调用方不能提交或回填。',
    ].join('\n'),
  };
  const { paths, components } = new OpenApiGeneratorV31(
    registry.definitions,
  ).generateDocument({ openapi: '3.1.0', info });
  return {
    openapi: '3.1.0',
    info,
    ...navigation,
    'x-evidence-model': document.manifest.id,
    'x-evidence-model-version': document.manifest.version,
    'x-evidence-hypermedia-format': format,
    paths: paths ?? {},
    components: {
      schemas: components?.schemas ?? {},
      examples: examplesForSchemas(routes),
    },
    'x-evidence-services': services.map(
      ({ id, kind, contextRef, routePrefixes, routes: owned }) => ({
        id,
        kind,
        contextRef,
        routePrefixes,
        routes: owned,
      }),
    ),
  };
};
