import path from 'node:path';
import {
  buildFmCheckReport,
  compiledDocument,
  derivedTraceability,
  pendingAssumptionsOf,
} from '@evidence/model-core';
import {
  compactCanonicalJson,
  prettyCanonicalJson,
  EntityIdSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import { writeWorkspaceFile, openWorkspace } from '@evidence/model-io';
import { withWorkspaceLease } from './lease.js';
import { readWorkspaceSnapshot } from './workspaces.js';

export function inspectModel(root: string, model: DomainModelDocument) {
  return {
    path: root,
    modelId: model.manifest.id,
    modelName: model.manifest.name,
    entities: model.entities.length,
    relationships: model.relationships.length,
    rules: model.rules.length,
  };
}
export function checkModel(model: DomainModelDocument, scopeRefs?: string[]) {
  scopeRefs?.forEach((ref) => EntityIdSchema.parse(ref));
  const { report } = buildFmCheckReport({
    model,
    ...(scopeRefs ? { scopeRefs } : {}),
  });
  return { report, pendingAssumptions: pendingAssumptionsOf(model) };
}
export function projectModel(
  model: DomainModelDocument,
  command: 'compile' | 'lineage',
) {
  const { report } = buildFmCheckReport({ model });
  if (!report.valid) throw new Error(report.errors.join('\n'));
  return command === 'compile'
    ? compiledDocument(model)
    : derivedTraceability(model);
}
export async function deriveWorkspace(
  root: string,
  command: 'compile' | 'lineage',
  compact: boolean,
) {
  return withWorkspaceLease([root], async () => {
    const workspace = openWorkspace(root);
    const model = await readCommandModel(root);
    const document = projectModel(model, command);
    const file = path.join(
      workspace.derived,
      command === 'compile' ? 'model.json' : 'lineage.json',
    );
    const json = compact
      ? compactCanonicalJson(document)
      : prettyCanonicalJson(document);
    await writeWorkspaceFile(workspace.root, file, json.trimEnd() + '\n');
    return file;
  });
}
export async function readCommandModel(root: string) {
  return (await readWorkspaceSnapshot(root, 'FM_INVALID:\n')).document;
}
