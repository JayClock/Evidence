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

import { rejectionBodyOf } from './rejectionExample.js';
import type {
  DeliveryExample,
  DeliveryRoute,
  DeliveryRouteMethod,
} from '../projection/routes.js';
import { componentName } from '../shared/primitives.js';
import {
  buildOpenApiTagMetadata,
  type OpenApiTagGroup,
  type OpenApiTagObject,
} from './tagGroups.js';
import { weaveHypermedia } from '../hypermedia/weaver.js';
import {
  withReadCacheContracts,
  type ReadCacheContract,
} from '../projection/cacheContract.js';
import {
  halSelf,
  HYPERMEDIA_MEDIA_TYPES,
  renderHypermedia,
  type HypermediaFormat,
  type HypermediaGraph,
} from '../hypermedia/format.js';
import {
  collectionRelOf,
  errorResponse,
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
  Partial<Record<ReturnType<typeof methodOf>, OperationObject>>
>;

export interface DeliveryContract extends OpenAPIObject {
  openapi: '3.1.0';
  tags?: OpenApiTagObject[];
  'x-tagGroups'?: readonly OpenApiTagGroup[];
  info: { title: string; version: string; description: string };
  paths: ContractPaths;
  components: Required<Pick<ComponentsObject, 'schemas' | 'examples'>>;
}

type ResponseConfig = Pick<ResponseObject, 'description' | 'headers'> & {
  content?: Record<string, ZodMediaTypeObject>;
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
        ...(value !== undefined && { value }),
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

const locationHeader = (accepted: boolean): HeaderObject => ({
  ...(accepted
    ? { description: '已受理请求的查询地址' }
    : { description: '新凭证地址' }),
  required: true,
  schema: { type: 'string', format: 'uri-reference' },
});

const cacheHeaders = ({
  cacheControl,
  vary,
  supportsEtag,
}: ReadCacheContract): Record<string, HeaderObject> => ({
  'Cache-Control': {
    description: '私有缓存必须在重用前验证；不允许共享缓存。',
    required: true,
    schema: { type: 'string', const: cacheControl },
  },
  Vary: {
    description: '影响响应选择的请求头（字段名不区分大小写）。',
    required: true,
    schema: { type: 'string', example: vary.join(', ') },
  },
  ...(supportsEtag && {
    ETag: {
      description: '表示验证器；可在 If-None-Match 中使用。',
      required: true,
      schema: { type: 'string' },
    },
  }),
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
      (example) => {
        const body = rejectionBodyOf(example.expect);
        // A story can assert only a subset of the error body. Keep its named
        // example but publish a concrete payload only if it satisfies the contract.
        return errorResponse.safeParse(body).success ? body : undefined;
      },
      matches,
    );
    return {
      'application/json': {
        schema: responseSchema.error,
        ...(entries.length > 0 && { examples: Object.fromEntries(entries) }),
      },
    };
  }
  if (status < 200 || status >= 300 || entityRef === undefined)
    return undefined;
  const hal = renderHypermedia(hypermedia, route.id, {
    format,
    selfHref:
      route.responseShape === 'collection' ? route.path : route.itemPath,
  });
  const entries = exampleEntries(
    route,
    ({ value }) => responseValue(route, value, hal),
    matches,
  );
  return {
    [HYPERMEDIA_MEDIA_TYPES[format]]: {
      schema: responseSchema.resource(entityRef, route.responseShape),
      ...(entries.length > 0 && { examples: Object.fromEntries(entries) }),
    },
  };
}

const operationOf = (
  route: DeliveryRoute,
  tags: string[],
  responseSchema: ReturnType<typeof registerSchemas>,
  hypermedia: HypermediaGraph,
  format: HypermediaFormat,
): RouteConfig & { responses: Record<string, ResponseConfig> } => ({
  method: methodOf(route.method),
  path: route.path,
  operationId: route.operationId,
  summary: route.summary,
  tags,
  parameters: [
    ...pathParameters(route),
    ...(route.cacheContract?.supportsEtag
      ? [
          {
            name: 'If-None-Match',
            in: 'header',
            description: '如果当前表示的 ETag 匹配，则返回 304。',
            schema: { type: 'string' },
          } satisfies ParameterObject,
        ]
      : []),
  ],
  ...(route.capabilities.length && route.method === 'POST'
    ? { 'x-evidence-capabilities': route.capabilities }
    : {}),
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
            ? { headers: { Location: locationHeader(status === 202) } }
            : (status === 200 || status === 304) && route.cacheContract
              ? { headers: cacheHeaders(route.cacheContract) }
              : {}),
          ...(content && { content }),
        } satisfies ResponseConfig,
      ];
    }),
  ),
});

export const generateDeliveryContract = (
  document: DomainModelDocument,
  candidates: readonly DeliveryRoute[],
  format: HypermediaFormat = 'hal',
  hypermedia = weaveHypermedia(document, candidates),
): { routes: readonly DeliveryRoute[]; openapi: DeliveryContract } => {
  const routes = withReadCacheContracts(document, candidates, hypermedia);
  const registry = new OpenAPIRegistry();
  const responseSchema = registerSchemas(registry, routes, format);
  const { byRoute, ...navigation } = buildOpenApiTagMetadata(document, routes);
  for (const route of routes)
    registry.registerPath(
      operationOf(
        route,
        byRoute.get(route.id)!,
        responseSchema,
        hypermedia,
        format,
      ),
    );

  const info = {
    title: document.manifest.name,
    version: document.manifest.version,
    description: [
      '由履约模型直接投影的契约：业务上下文路径对应只可创建和读取的凭证，领域上下文为持久化主体与标的物聚合提供服务间只读支撑契约，其写生命周期由领域服务独立管理。',
      '凭证主键由服务端生成，业务时间由服务端打点，派生值由服务端计算，调用方不能提交或回填。',
    ].join('\n'),
  };
  const { paths, components } = new OpenApiGeneratorV31(
    registry.definitions,
  ).generateDocument({ openapi: '3.1.0', info });
  return {
    routes,
    openapi: {
      openapi: '3.1.0',
      info,
      ...navigation,
      paths: paths ?? {},
      components: {
        schemas: components?.schemas ?? {},
        examples: examplesForSchemas(routes),
      },
    },
  };
};
