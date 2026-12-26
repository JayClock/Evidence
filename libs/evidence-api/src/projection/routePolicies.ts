import {
  DEFAULT_WORKSPACE_CONFIG,
  fixedProblem,
  type DeliveryProjectionPolicy,
} from '@evidence/delivery-contracts';
import { withReadCacheContracts } from './cacheContract.js';
import type { DomainModelDocument } from '@evidence/schema';
import type { DeliveryRoute } from './routes.js';

export function applyRoutePolicies(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
  policy: DeliveryProjectionPolicy = DEFAULT_WORKSPACE_CONFIG.delivery,
): DeliveryRoute[] {
  const publicContexts = new Set(policy.auth.publicReadContexts);
  if (policy.auth.scheme === 'none') publicContexts.add('domain');
  const anonymous = new Map(
    document.entities.flatMap((entity) =>
      entity.category === 'context' &&
      [entity.id, entity.key, entity.kind].some((key) =>
        publicContexts.has(key),
      )
        ? [[entity.id, entity.kind] as const]
        : [],
    ),
  );
  const configured = routes.map((route): DeliveryRoute => {
    const requiresAuth =
      policy.auth.scheme !== 'none' &&
      (route.requiresAuth === true ||
        !(route.method === 'GET' && anonymous.has(route.contextRef)));
    const idempotencyHeader =
      !route.domainWrite &&
      route.method === 'POST' &&
      route.shape === 'collection' &&
      !route.uniquenessScope &&
      policy.idempotency.collectionWriteMode !== 'disabled'
        ? {
            name: policy.idempotency.headerName,
            required: policy.idempotency.collectionWriteMode === 'required',
            payloadMismatchStatus: policy.idempotency.payloadMismatchStatus,
          }
        : undefined;
    const pagination =
      route.method === 'GET' && route.responseShape === 'collection'
        ? policy.pagination
        : undefined;
    const responses = [
      ...route.responses,
      {
        status: fixedProblem('route.methodNotAllowed').status,
        description: '该资源不支持此方法',
      },
      {
        status: fixedProblem('request.notAcceptable').status,
        description: '不支持请求的响应媒体类型',
      },
    ];
    if (pagination && pagination.style !== 'none')
      responses.push({
        status: fixedProblem('request.malformed').status,
        description: '分页参数无效',
      });
    if (requiresAuth)
      responses.push({
        status: fixedProblem('auth.unauthenticated').status,
        description: '缺少有效的认证凭据',
      });
    if (idempotencyHeader) {
      const status = idempotencyHeader.payloadMismatchStatus;
      const mismatch = '同一幂等键不能用于不同的请求体';
      const index = responses.findIndex(
        (response) => response.status === status,
      );
      if (index < 0) responses.push({ status, description: mismatch });
      else
        responses[index] = {
          ...responses[index]!,
          description: `${responses[index]!.description}；${mismatch}`,
        };
    }
    return {
      ...route,
      // A public domain representation must be discoverable under the same
      // policy in HAL, the interaction map and the HTTP dispatcher. An explicit
      // read denial forces authentication and preserves the named reader set.
      ...(route.method === 'GET' &&
        !route.requiresAuth &&
        anonymous.get(route.contextRef) === 'domain' && {
          allowedPartyRoleRefs: [],
        }),
      hypermedia: policy.hypermedia,
      requiresAuth,
      responses,
      ...(idempotencyHeader && { idempotencyHeader }),
      ...(pagination && { pagination }),
    };
  });
  return withReadCacheContracts(document, configured, policy);
}
