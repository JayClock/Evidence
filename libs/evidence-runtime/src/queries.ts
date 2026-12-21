import path from 'node:path';
import {
  compareImplementationImpact,
  type ImplementationImpactResult,
} from '@evidence/acceptance';
import {
  projectWorkspaceImplementation,
  readWorkspaceDeliverableInputs,
} from '@evidence/delivery-pipeline';
import { bindDefaultProduct } from '@evidence/acceptance-compiler';
import {
  analyzeTraceability,
  buildFmCheckReport,
  compiledDocument,
  pendingAssumptionsOf,
  modelCheckOf,
} from '@evidence/model-core';
import {
  compactCanonicalJson,
  prettyCanonicalJson,
  EntityIdSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  writeWorkspaceFile,
  openWorkspace,
  readModelDirectory,
  modelDigestOf,
} from '@evidence/model-io';
import { withWorkspaceLease } from './lease.js';
export { queryWorkspaceImplementation } from '@evidence/delivery-pipeline';

async function implementationManifestFromSource(rootPath: string) {
  const { document, sourcePaths } = await readWorkspaceSnapshot(
    rootPath,
    'FM_INVALID:\n',
  );
  const { effectiveConfig } = readWorkspaceDeliverableInputs(
    openWorkspace(rootPath),
  );
  const projection = await projectWorkspaceImplementation(document, {
    effectiveConfig,
    sourcePaths,
    publication: true,
  });
  if (projection.kind !== 'publication')
    throw new Error('Expected an implementation manifest');
  return projection.artifacts.manifest;
}

export async function implementationImpact(
  root: string,
  baseline?: string,
): Promise<ImplementationImpactResult> {
  if (!baseline)
    return {
      status: 'unknown',
      reason: 'A baseline workspace is required.',
    };
  const current = await implementationManifestFromSource(root);
  const previous =
    baseline === root
      ? current
      : await implementationManifestFromSource(baseline);
  return compareImplementationImpact(previous, current);
}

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
export const checkModel = bindDefaultProduct(
  'verify',
  'verify.model-check',
  'cli.check',
  function checkModel(model: DomainModelDocument, scopeRefs?: string[]) {
    scopeRefs?.forEach((ref) => EntityIdSchema.parse(ref));
    const { report } = buildFmCheckReport({
      model,
      ...(scopeRefs ? { scopeRefs } : {}),
    });
    return {
      report,
      modelCheck: modelCheckOf(report, model.manifest.id),
      pendingAssumptions: pendingAssumptionsOf(model),
    };
  },
);
export function projectModel(
  model: DomainModelDocument,
  command: 'compile' | 'lineage',
) {
  const { report } = buildFmCheckReport({ model });
  if (!report.valid) throw new Error(report.errors.join('\n'));
  return command === 'compile'
    ? compiledDocument(model)
    : analyzeTraceability(model).document;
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

export async function readWorkspaceSnapshot(
  rootPath: string,
  issuePrefix = '',
) {
  const { root, model } = openWorkspace(rootPath);
  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = await readModelDirectory(model);
    const sourceDigest = modelDigestOf(parsed.files);
    if (modelDigestOf((await readModelDirectory(model)).files) !== sourceDigest)
      continue;
    if (parsed.issues.length)
      throw new Error(
        issuePrefix +
          parsed.issues
            .map((issue) => issue.path + ': ' + issue.message)
            .join('\n'),
      );
    return {
      root,
      document: parsed.document,
      issues: parsed.issues,
      sourcePaths: parsed.sourcePaths,
      sourceDigest,
    };
  }
  throw new Error('SOURCE_CHANGED: workspace changed during read');
}
