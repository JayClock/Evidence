const archetypeTemplate = <const Id extends string>(id: Id) => ({
  id,
  archetypeId: id,
});

export const starterModelTemplates = [
  {
    id: 'blank',
    name: '空白模型',
    description:
      '只有 model.json 的空源树，适合已经想清楚业务边界的建模者从零开始。',
  },
  {
    id: 'procurement',
    archetypeId: 'goods-procurement',
    name: '公对公商品采购履约',
    description:
      '询价与报价、采购协议，加上发货、支付、开票三组履约项与对应凭证。',
  },
  {
    id: 'subscription',
    archetypeId: 'content-subscription',
    name: '专栏订阅与断更补偿',
    description:
      '订阅付款与内容访问两组履约项，断更退款作为违约触发项，付款由支付协议上下文支撑。',
  },
  {
    id: 'service_blueprint',
    name: '服务蓝图起点',
    description:
      '把服务蓝图的阶段与活动落成一条最小链路：方案征询、服务合同、交付验收。',
  },
  archetypeTemplate('freight-transport'),
  archetypeTemplate('insurance-settlement'),
  archetypeTemplate('iterative-delivery'),
  archetypeTemplate('video-entitlement'),
  archetypeTemplate('goal-assessment'),
  archetypeTemplate('retail-order'),
  archetypeTemplate('venue-reservation'),
  archetypeTemplate('metered-billing'),
  archetypeTemplate('renovation-project'),
  archetypeTemplate('laboratory-service'),
] as const;

export type ProjectTemplateId = (typeof starterModelTemplates)[number]['id'];

export interface ProjectTemplateMeta {
  id: ProjectTemplateId;
  archetypeId?: string;
  name: string;
  description: string;
  entityCount: number;
  relationshipCount: number;
  ruleCount: number;
}

export const starterModelAssetNames = [
  ...starterModelTemplates.map(({ id }) => `${id}.json`),
  'NOTICE.txt',
];

export function isProjectTemplateId(id: string): id is ProjectTemplateId {
  return starterModelTemplates.some((template) => template.id === id);
}
