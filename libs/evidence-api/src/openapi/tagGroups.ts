import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import type { DeliveryRoute } from '../projection/routes.js';

const catalog = [
  {
    name: 'flow:registration',
    'x-displayName': '领域资源建档',
    description: '登记系统管理的主体与标的物。',
  },
  {
    name: 'flow:pre_contract',
    'x-displayName': '签约前征询与提案',
    description: '发起征询与提交方案。',
  },
  {
    name: 'flow:signing',
    'x-displayName': '契约签署',
    description: '签署契约，确立双方权责。',
  },
  {
    name: 'flow:fulfillment',
    'x-displayName': '正常履约',
    description: '发起履约请求与登记确认凭证。',
  },
  {
    name: 'flow:breach_compensation',
    'x-displayName': '违约补偿',
    description: '违约后发起补偿请求与登记补偿结果。',
  },
  {
    name: 'flow:escalation',
    'x-displayName': '争议升级与终局救济',
    description: '记录仲裁、诉讼或解约移交。',
  },
  {
    name: 'flow:queries',
    'x-displayName': '台账与详情查询',
    description: '读取凭证与领域资源详情、集合及关联台账。',
  },
] as const;

type FlowTag = (typeof catalog)[number]['name'];
export interface OpenApiTagObject {
  name: FlowTag;
  'x-displayName': string;
  description: string;
}
export interface OpenApiTagGroup {
  name: string;
  tags: readonly FlowTag[];
}

const groups: OpenApiTagGroup[] = [
  {
    name: '正常业务流（Primary Flow）',
    tags: [
      'flow:registration',
      'flow:pre_contract',
      'flow:signing',
      'flow:fulfillment',
    ],
  },
  {
    name: '异常处置流（Exception & Remedy Flow）',
    tags: ['flow:breach_compensation', 'flow:escalation'],
  },
  { name: '查询与台账（Queries）', tags: ['flow:queries'] },
];

/** A scoped contract advertises exactly the tags used by its selected operations. */
export function metadataForTags(used: ReadonlySet<string>): {
  tags: OpenApiTagObject[];
  'x-tagGroups': OpenApiTagGroup[];
} {
  return {
    tags: catalog
      .filter(({ name }) => used.has(name))
      .map((tag) => ({ ...tag })),
    'x-tagGroups': groups.flatMap(({ name, tags }) => {
      const present = tags.filter((tag) => used.has(tag));
      return present.length ? [{ name, tags: present }] : [];
    }),
  };
}

function tagsFor(
  route: DeliveryRoute,
  compensation: ReadonlySet<string>,
): FlowTag[] {
  switch (route.purpose) {
    case 'register':
      return ['flow:registration'];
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
      const requests =
        route.requestRefs ?? (route.requestRef ? [route.requestRef] : []);
      if (!requests.some((ref) => compensation.has(ref)))
        return ['flow:fulfillment'];
      // A shared result can close both an ordinary request and a remedy.
      return requests.every((ref) => compensation.has(ref))
        ? ['flow:breach_compensation']
        : ['flow:fulfillment', 'flow:breach_compensation'];
    }
  }
}

export function buildOpenApiTagMetadata(
  document: DomainModelDocument,
  routes: readonly DeliveryRoute[],
) {
  const compensation = new Set(
    document.relationships
      .filter(
        (edge) =>
          edge.kind === 'references' && edge.flowKind === 'breach_compensation',
      )
      .map((edge) => edge.sourceRef),
  );
  const byRoute = new Map(
    routes.map((route) => [route.id, tagsFor(route, compensation)]),
  );
  return { byRoute, ...metadataForTags(new Set([...byRoute.values()].flat())) };
}
