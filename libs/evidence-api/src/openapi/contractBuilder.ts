import { summaryOf } from '../projection/summary.js';
import { storyStepInstanceId } from '@evidence/model-core';
import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  type RouteConfig,
  type ZodMediaTypeObject,
  type ZodRequestBody,
} from '@asteasolutions/zod-to-openapi';
import {
  DEFAULT_WORKSPACE_CONFIG,
  type DeliveryProjectionPolicy,
} from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import type {
  ComponentsObject,
  ExampleObject,
  HeaderObject,
  OpenAPIObject,
  OperationObject,
  ParameterObject,
  ResponseObject,
  SecuritySchemeObject,
} from 'openapi3-ts/oas31';

import { rejectionBodyOf } from './rejectionExample.js';
import { PROBLEM_MEDIA_TYPE } from '../hypermedia/problem.js';
import { apiRootRoute } from '../projection/routes.js';
import {
  collectionLinks,
  lifecycleHeaders,
  rootLinks,
} from '../hypermedia/discovery.js';
import type {
  DeliveryExample,
  DeliveryRoute,
  DeliveryRouteMethod,
} from '../projection/routes.js';
import { componentName } from '../shared/primitives.js';
import {
  buildOpenApiTagMetadata,
  compensationRequestsOf,
  type OpenApiTagObject,
} from './tagGroups.js';
import { weaveHypermedia } from '../hypermedia/weaver.js';
import type { ReadCacheContract } from '../projection/cacheContract.js';
import { applyRoutePolicies } from '../projection/routePolicies.js';
import { readApiContract } from './apiContract.js';
import { isProposalContractRead } from '../projection/routeHelpers.js';
import {
  halSelf,
  HAL_MEDIA_TYPE,
  renderHypermedia,
  type HypermediaPolicy,
  type HypermediaGraph,
} from '../hypermedia/format.js';
import {
  collectionRelOf,
  registerSchemas,
  requestSchema,
} from './contractSchemas.js';

const methods = {
  GET: 'get',
  POST: 'post',
  PATCH: 'patch',
  PUT: 'put',
  DELETE: 'delete',
} as const satisfies Record<DeliveryRouteMethod, RouteConfig['method']>;
export const methodOf = (method: DeliveryRouteMethod) => methods[method];

type ContractPaths = Record<
  string,
  Partial<Record<ReturnType<typeof methodOf>, OperationObject>>
>;

export interface DeliveryContract extends OpenAPIObject {
  openapi: '3.1.0';
  tags?: OpenApiTagObject[];
  info: { title: string; version: string; description: string };
  paths: ContractPaths;
  components: Required<Pick<ComponentsObject, 'schemas' | 'examples'>> &
    Pick<ComponentsObject, 'securitySchemes'>;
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

const examplesForSchemas = (
  routes: readonly DeliveryRoute[],
): Record<string, ExampleObject> =>
  Object.fromEntries(
    routes.flatMap((route) =>
      route.id === `route.read.${route.entityRef}`
        ? exampleEntries(
            route,
            ({ value }) => ({
              ...value,
              _links: halSelf(route.itemPath, route.hypermedia),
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
  { value, label }: DeliveryExample,
  hypermedia: ReturnType<typeof renderHypermedia>,
): ExampleValue => {
  const fields = isProposalContractRead(route) ? { id: value.id } : value;
  return route.responseShape === 'collection'
    ? {
        _links: collectionLinks(route, route.path, { total: 1 }),
        _embedded: {
          [collectionRelOf(route)]: [
            {
              ...summaryOf(route, fields),
              id: value.id ?? storyStepInstanceId(label, value),
              _links: halSelf(route.itemPath, route.hypermedia),
            },
          ],
        },
        ...(route.pagination?.style === 'cursor'
          ? { nextCursor: null }
          : {
              total: 1,
              ...(route.pagination?.style === 'offset' && {
                limit: route.pagination.defaultPageSize,
                offset: 0,
              }),
            }),
      }
    : { ...fields, ...hypermedia };
};

/** The same named request and HAL response bodies published in the OpenAPI operation. */
export const reviewExamplesOf = (
  route: DeliveryRoute,
  hypermedia: HypermediaGraph,
) => {
  if (route.examples.length === 0) return [];
  const hal = renderHypermedia(hypermedia, route.id, {
    policy: route.hypermedia,
    selfHref:
      route.responseShape === 'collection' ? route.path : route.itemPath,
  });
  return route.examples.map((example) => ({
    ...example,
    ...(route.method !== 'GET' && route.method !== 'DELETE'
      ? { requestBody: requestValue(route, example) }
      : {}),
    responseBody:
      example.expectedStatus >= 400
        ? rejectionBodyOf(example.expect, example.expectedStatus, route.path)
        : responseValue(route, example, hal),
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
    description: '当前业务表示的缓存策略。',
    required: true,
    schema: { type: 'string', const: cacheControl },
  },
  ...(vary.length > 0 && {
    Vary: {
      description: '影响响应选择的请求头（字段名不区分大小写）。',
      required: true,
      schema: { type: 'string', example: vary.join(', ') },
    },
  }),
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
): ResponseConfig['content'] {
  const matches = (example: DeliveryExample) =>
    example.expectedStatus === status;
  if (status >= 400) {
    const entries = exampleEntries(
      route,
      (example) => rejectionBodyOf(example.expect, status, route.path),
      matches,
    );
    return {
      [PROBLEM_MEDIA_TYPE]: {
        schema: responseSchema.error,
        ...(entries.length > 0 && { examples: Object.fromEntries(entries) }),
      },
    };
  }
  if (status < 200 || status >= 300 || entityRef === undefined)
    return undefined;
  const hal = renderHypermedia(hypermedia, route.id, {
    policy: route.hypermedia,
    selfHref:
      route.responseShape === 'collection' ? route.path : route.itemPath,
  });
  const entries = exampleEntries(
    route,
    (example) => responseValue(route, example, hal),
    matches,
  );
  return {
    [HAL_MEDIA_TYPE]: {
      schema:
        isProposalContractRead(route) && route.responseShape === 'item'
          ? responseSchema.contractIndexEntry
          : responseSchema.resource(entityRef, route.responseShape),
      ...(entries.length > 0 && { examples: Object.fromEntries(entries) }),
    },
  };
}

function policyParameters(route: DeliveryRoute): ParameterObject[] {
  const result: ParameterObject[] = [];
  if (route.idempotencyHeader) {
    const { name, required } = route.idempotencyHeader;
    result.push({
      name,
      in: 'header',
      required,
      schema: { type: 'string', minLength: 1 },
    });
  }
  const pagination = route.pagination;
  if (pagination && pagination.style !== 'none') {
    result.push(
      pagination.style === 'cursor'
        ? {
            name: 'cursor',
            in: 'query',
            schema: { type: 'string', minLength: 1 },
          }
        : {
            name: 'offset',
            in: 'query',
            schema: { type: 'integer', minimum: 0, default: 0 },
          },
    );
    result.push({
      name: 'limit',
      in: 'query',
      schema: {
        type: 'integer',
        minimum: 1,
        maximum: pagination.maxPageSize,
        default: pagination.defaultPageSize,
      },
    });
  }
  return result;
}

function securitySchemesOf(
  auth: DeliveryProjectionPolicy['auth'],
): Record<string, SecuritySchemeObject> {
  switch (auth.scheme) {
    case 'none':
      return {};
    case 'bearer':
      return { BearerAuth: { type: 'http', scheme: 'bearer' } };
    case 'apiKey':
      return {
        ApiKeyAuth: { type: 'apiKey', in: 'header', name: auth.apiKeyHeader },
      };
    case 'header':
      return {
        RoleHeader: {
          type: 'apiKey',
          in: 'header',
          name: auth.roleHeader,
          description: 'Role asserted by a trusted gateway or test fixture.',
        },
        ActorHeader: {
          type: 'apiKey',
          in: 'header',
          name: auth.actorHeader,
          description: 'Subject asserted by a trusted gateway or test fixture.',
        },
      };
  }
}

function protocolHeaders(
  policy: HypermediaPolicy,
  status: number,
): Record<string, HeaderObject> {
  return {
    Allow: {
      description: '资源支持的 HTTP 方法',
      required: status === 405,
      schema: { type: 'string' },
    },
    ...(status === 304 && {
      Link: {
        description: '资源与服务发现链接（RFC 8288）',
        schema: { type: 'string' },
      },
    }),
    ...Object.fromEntries(
      Object.entries(lifecycleHeaders(policy)).map(([key, value]) => [
        key,
        { schema: { type: 'string', const: value } },
      ]),
    ),
  };
}

const operationOf = (
  route: DeliveryRoute,
  tags: string[],
  responseSchema: ReturnType<typeof registerSchemas>,
  hypermedia: HypermediaGraph,
  security: Record<string, string[]>,
): RouteConfig & { responses: Record<string, ResponseConfig> } => ({
  method: methodOf(route.method),
  path: route.path,
  operationId: route.operationId,
  summary: route.summary,
  tags,
  ...(Object.keys(security).length && {
    security: route.requiresAuth ? [security] : [],
  }),
  parameters: [
    ...pathParameters(route),
    ...policyParameters(route),
    ...(route.domainWrite?.requiresIfMatch
      ? [
          {
            name: 'If-Match',
            in: 'header',
            required: true,
            description: '最新的强聚合 ETag',
            schema: { type: 'string', pattern: '^"[^" ]+"$' },
          } satisfies ParameterObject,
        ]
      : []),
    ...(!route.domainWrite && route.cacheContract?.supportsEtag
      ? [
          {
            name: 'If-None-Match',
            in: 'header',
            description: '如果当前表示的 ETag 匹配，则返回 304。',
            schema: { type: 'string' },
          } satisfies ParameterObject,
          {
            name: 'If-Match',
            in: 'header',
            description: '要求资源存在（*）或强验证器匹配，否则返回 412。',
            schema: { type: 'string' },
          } satisfies ParameterObject,
        ]
      : []),
  ],
  ...(route.method !== 'GET' && route.method !== 'DELETE'
    ? { request: { body: requestBody(route) } }
    : {}),
  responses: Object.fromEntries(
    route.responses.map((response) => {
      const { status, description } = response;
      const content = responseContent(
        route,
        response,
        responseSchema,
        hypermedia,
      );
      return [
        String(status),
        {
          description,
          headers: {
            ...protocolHeaders(route.hypermedia!, status),
            ...((status === 201 || status === 202) && {
              Location: locationHeader(status === 202),
            }),
            ...(route.domainWrite &&
              status < 300 && {
                ETag: {
                  required: true,
                  description: '写入后的聚合版本',
                  schema: { type: 'string', pattern: '^"[^" ]+"$' },
                },
              }),
            ...(!route.domainWrite &&
              (status === 200 || status === 304) &&
              route.cacheContract &&
              cacheHeaders(route.cacheContract)),
          },
          ...(content && { content }),
        } satisfies ResponseConfig,
      ];
    }),
  ),
});

export const generateDeliveryContract = (
  document: DomainModelDocument,
  candidates: readonly DeliveryRoute[],
  hypermedia = weaveHypermedia(document, candidates),
  policy: DeliveryProjectionPolicy = DEFAULT_WORKSPACE_CONFIG.delivery,
): { routes: readonly DeliveryRoute[]; openapi: DeliveryContract } => {
  return projectDeliveryOpenApi(
    document.manifest.name,
    compensationRequestsOf(document),
    applyRoutePolicies(document, candidates, policy),
    hypermedia,
    policy,
  );
};

export function projectApiOpenApi(input: unknown) {
  const {
    modelName,
    compensationRequestRefs,
    routes,
    hypermedia: links,
    affordances,
    policy,
  } = readApiContract(input).data;
  return projectDeliveryOpenApi(
    modelName,
    compensationRequestRefs,
    routes,
    { links, affordances },
    policy,
  ).openapi;
}

function projectDeliveryOpenApi(
  modelName: string,
  compensationRequestRefs: readonly string[],
  routes: readonly DeliveryRoute[],
  hypermedia: HypermediaGraph,
  policy: DeliveryProjectionPolicy,
): { routes: readonly DeliveryRoute[]; openapi: DeliveryContract } {
  const securitySchemes = securitySchemesOf(policy.auth);
  const security = Object.fromEntries(
    Object.keys(securitySchemes).map((name) => [name, []]),
  );
  const registry = new OpenAPIRegistry();
  const responseSchema = registerSchemas(registry, routes);
  const { byRoute, ...navigation } = buildOpenApiTagMetadata(
    new Set(compensationRequestRefs),
    routes,
    policy.hypermedia.exposeApiRoot,
  );
  if (policy.hypermedia.exposeApiRoot) {
    const _links = rootLinks(routes, policy.hypermedia, undefined, true);
    registry.registerPath({
      ...apiRootRoute,
      method: 'get',
      tags: ['flow:queries'],
      ...(Object.keys(security).length && { security: [security] }),
      responses: {
        200: {
          description: apiRootRoute.summary,
          headers: protocolHeaders(policy.hypermedia, 200),
          content: {
            [HAL_MEDIA_TYPE]: {
              schema: responseSchema.root(Object.keys(_links)),
              example: { _links },
            },
          },
        },
        ...Object.fromEntries(
          [...(Object.keys(security).length ? [401] : []), 405, 406].map(
            (status) => [
              status,
              {
                description:
                  status === 401
                    ? '缺少有效的认证凭据'
                    : status === 405
                      ? '该资源不支持此方法'
                      : '不支持请求的响应媒体类型',
                headers: protocolHeaders(policy.hypermedia, status),
                content: {
                  [PROBLEM_MEDIA_TYPE]: { schema: responseSchema.error },
                },
              },
            ],
          ),
        ),
      },
    });
  }
  for (const route of routes)
    registry.registerPath(
      operationOf(
        route,
        byRoute.get(route.id)!,
        responseSchema,
        hypermedia,
        security,
      ),
    );

  const info = {
    title: modelName,
    version: '0.0.0',
    description: [
      routes.some((route) => route.domainWrite)
        ? '业务上下文只创建和读取凭证。领域写入受聚合边界、角色与强 ETag 保护。'
        : '由履约模型直接投影的契约：业务上下文路径对应只可创建和读取的凭证，领域上下文为持久化主体与标的物聚合提供服务间只读支撑契约，其写生命周期由领域服务独立管理。',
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
        ...(Object.keys(securitySchemes).length && { securitySchemes }),
      },
    },
  };
}
