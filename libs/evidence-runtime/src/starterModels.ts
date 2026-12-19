import { readRegularFile } from '@evidence/model-io';
import { resolve } from 'node:path';
import {
  DomainModelDocumentSyntaxSchema,
  type DomainModelDocument,
} from '@evidence/schema';
export type ProjectTemplateId =
  | 'blank'
  | 'procurement'
  | 'subscription'
  | 'service_blueprint';

/** What the dashboard shows on a template card. */
export interface ProjectTemplateMeta {
  id: ProjectTemplateId;
  name: string;
  description: string;
  entityCount: number;
  relationshipCount: number;
  ruleCount: number;
} /** Manifest fields a caller supplies when a project is created. */
export interface StarterContext {
  /** Business name the manifest carries and the dashboard shows. */
  name: string;
  /** Manifest id, unique inside one workspace. */
  modelId: string;
}

/** Manifest version every starter is written with. */
const TEMPLATES: readonly Pick<
  ProjectTemplateMeta,
  'id' | 'name' | 'description'
>[] = [
  {
    id: 'blank',
    name: '空白模型',
    description:
      '只有 model.json 的空源树，适合已经想清楚业务边界的建模者从零开始。',
  },
  {
    id: 'procurement',
    name: '公对公商品采购履约',
    description:
      '询价与报价、采购协议，加上发货、支付、开票三组履约项与对应凭证。',
  },
  {
    id: 'subscription',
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
];

export function createStarterModels(templateDirectory: string) {
  const documents = new Map<ProjectTemplateId, DomainModelDocument>();
  const templateDocument = (id: ProjectTemplateId): DomainModelDocument => {
    const cached = documents.get(id);
    if (cached) return cached;
    const source = readRegularFile(resolve(templateDirectory, id + '.json'));
    if (!source) throw new Error(`Missing starter model: ${id}`);
    const document = DomainModelDocumentSyntaxSchema.parse(
      JSON.parse(source.toString('utf8')),
    );
    documents.set(id, document);
    return document;
  };

  const createStarterDocument = (
    templateId: ProjectTemplateId,
    context: StarterContext,
  ): DomainModelDocument => {
    const id =
      TEMPLATES.find((template) => template.id === templateId)?.id ?? 'blank';
    const document = structuredClone(templateDocument(id));
    document.manifest.id = context.modelId;
    document.manifest.name = context.name;
    return document;
  };

  const listProjectTemplates = (): readonly ProjectTemplateMeta[] =>
    TEMPLATES.map((template) => {
      const document = templateDocument(template.id);
      return {
        ...template,
        entityCount: document.entities.length,
        relationshipCount: document.relationships.length,
        ruleCount: document.rules.length,
      };
    });
  return { createStarterDocument, listProjectTemplates };
}
