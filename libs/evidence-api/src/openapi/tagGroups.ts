import { routeRequestRefs } from '../projection/routeHelpers.js';
import type { DomainModelDocument } from '@evidence/schema';
import type { DeliveryRoute } from '../projection/routes.js';

const catalog = [
  { name: 'flow:domain', description: '维护领域聚合及其子资源。' },
  {
    name: 'flow:pre_contract',
    description: '发起征询与提交方案。',
  },
  {
    name: 'flow:signing',
    description: '签署契约，确立双方权责。',
  },
  {
    name: 'flow:fulfillment',
    description: '发起履约请求与登记确认凭证。',
  },
  {
    name: 'flow:breach_compensation',
    description: '违约后发起补偿请求与登记补偿结果。',
  },
  {
    name: 'flow:escalation',
    description: '记录仲裁、诉讼或解约移交。',
  },
  {
    name: 'flow:queries',
    description: '读取凭证与领域资源详情、集合及关联台账。',
  },
] as const;

type FlowTag = (typeof catalog)[number]['name'];
export interface OpenApiTagObject {
  name: FlowTag;
  description: string;
}

/** A scoped contract advertises exactly the tags used by its selected operations. */
export function metadataForTags(used: ReadonlySet<string>): {
  tags: OpenApiTagObject[];
} {
  return {
    tags: catalog
      .filter(({ name }) => used.has(name))
      .map((tag) => ({ ...tag })),
  };
}

function tagsFor(
  route: DeliveryRoute,
  compensation: ReadonlySet<string>,
): FlowTag[] {
  switch (route.purpose) {
    case 'create':
    case 'update':
    case 'replace':
    case 'delete':
      return ['flow:domain'];
    case 'open':
    case 'propose':
      return ['flow:pre_contract'];
    case 'sign':
      return ['flow:signing'];
    case 'request':
      return ['flow:fulfillment'];
    case 'compensate':
      return ['flow:breach_compensation'];
    case 'escalate':
      return ['flow:escalation'];
    case 'read':
      return ['flow:queries'];
    case 'confirm': {
      const requests = routeRequestRefs(route);
      if (!requests.some((ref) => compensation.has(ref)))
        return ['flow:fulfillment'];
      // A shared result can close both an ordinary request and a remedy.
      return requests.every((ref) => compensation.has(ref))
        ? ['flow:breach_compensation']
        : ['flow:fulfillment', 'flow:breach_compensation'];
    }
  }
}

export function compensationRequestsOf(
  document: DomainModelDocument,
): string[] {
  return [
    ...new Set(
      document.relationships
        .filter(
          (edge) =>
            edge.kind === 'references' &&
            edge.flowKind === 'breach_compensation',
        )
        .map((edge) => edge.sourceRef),
    ),
  ].sort();
}

export function buildOpenApiTagMetadata(
  compensation: ReadonlySet<string>,
  routes: readonly DeliveryRoute[],
  includeRoot: boolean,
) {
  const byRoute = new Map(
    routes.map((route) => [route.id, tagsFor(route, compensation)]),
  );
  const used = new Set([...byRoute.values()].flat());
  if (includeRoot) used.add('flow:queries');
  return { byRoute, ...metadataForTags(used) };
}
