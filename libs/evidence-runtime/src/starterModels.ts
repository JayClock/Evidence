import {
  isProjectTemplateId,
  starterModelTemplates,
  type ProjectTemplateId,
  type ProjectTemplateMeta,
} from '@evidence/model-core';
import { readRegularFile } from '@evidence/model-io';
import { resolve } from 'node:path';
import {
  DomainModelDocumentSyntaxSchema,
  type DomainModelDocument,
} from '@evidence/schema';
export type {
  ProjectTemplateId,
  ProjectTemplateMeta,
} from '@evidence/model-core';

/** Manifest fields a caller supplies when a project is created. */
export interface StarterContext {
  /** Business name the manifest carries and the dashboard shows. */
  name: string;
  /** Manifest id, unique inside one workspace. */
  modelId: string;
}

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
    const document = structuredClone(
      templateDocument(isProjectTemplateId(templateId) ? templateId : 'blank'),
    );
    document.manifest.id = context.modelId;
    document.manifest.name = context.name;
    return document;
  };

  const listProjectTemplates = (): readonly ProjectTemplateMeta[] =>
    starterModelTemplates.map((template) => {
      const document = templateDocument(template.id);
      return {
        ...template,
        name: 'name' in template ? template.name : document.manifest.name,
        description:
          'description' in template
            ? template.description
            : (document.manifest.description ?? ''),
        entityCount: document.entities.length,
        relationshipCount: document.relationships.length,
        ruleCount: document.rules.length,
      };
    });
  return { createStarterDocument, listProjectTemplates };
}
