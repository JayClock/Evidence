import {
  bindDefaultProduct,
  requireProductOutputs,
  resolveExportProducts,
  type ExportProduct,
} from '@evidence/acceptance-compiler/products';
import { WORKSPACE_RELATIVE_PATHS } from '@evidence/model-io';
import {
  githubActionsProjector,
  type WorkflowRenderOptions,
} from './githubActionsProjector.js';

type Files = Readonly<Record<string, string>>;

const renderRegisteredWorkflows = bindDefaultProduct(
  'export',
  'github.native-workflows',
  'pipeline.githubActionsProjector',
  githubActionsProjector,
);

export function renderDefaultWorkflows(
  options?: WorkflowRenderOptions,
  render = renderRegisteredWorkflows,
) {
  const { products } = resolveExportProducts({
    openapi: false,
    tests: false,
    agentsMd: false,
    githubWorkflows: true,
  });
  const files = render(options);
  assertDeliveryProducts(products, { workflows: files });
  return files;
}

const {
  releaseDir,
  implementationDir,
  developmentDir,
  documentationDir,
  acceptanceDir,
  storiesDir,
  workflowsDir,
} = WORKSPACE_RELATIVE_PATHS;

export function assertDeliveryProducts(
  products: readonly ExportProduct[],
  {
    releaseFiles,
    storyFiles,
    acceptanceFiles,
    implementationFiles,
    developmentFiles,
    documentationFiles,
    workflows,
    workspaceIndex,
    markdownManifest,
    agentEntryBlock,
    requiredReleaseFiles,
  }: {
    releaseFiles?: Files;
    storyFiles?: Files;
    acceptanceFiles?: Files;
    implementationFiles?: Files;
    developmentFiles?: Files;
    documentationFiles?: Files;
    workflows?: Files;
    workspaceIndex?: { path: string; content: string };
    markdownManifest?: string;
    agentEntryBlock?: string;
    requiredReleaseFiles?: readonly string[];
  },
) {
  const outputs = {
    [releaseDir]: releaseFiles,
    [storiesDir]: storyFiles,
    [acceptanceDir]: acceptanceFiles,
    [implementationDir]: implementationFiles,
    [developmentDir]: developmentFiles,
    [documentationDir]: documentationFiles,
    [workflowsDir]: workflows,
  };
  const present = (content: string | undefined) =>
    typeof content === 'string' && content.length > 0;
  function hasOutput(file: string) {
    if (file === workspaceIndex?.path) return present(workspaceIndex.content);
    if (file === `${WORKSPACE_RELATIVE_PATHS.evidenceDir}/markdown.json`)
      return present(markdownManifest);
    if (file === 'AGENTS.md') return present(agentEntryBlock);
    for (const [directory, files] of Object.entries(outputs))
      if (file.startsWith(directory + '/'))
        return present(files?.[file.slice(directory.length + 1)]);
    return false;
  }
  for (const product of products) requireProductOutputs(product, hasOutput);
  for (const file of requiredReleaseFiles ?? [])
    if (!hasOutput(`${releaseDir}/${file}`))
      throw new Error(`DEFAULT_PRODUCT_OUTPUT: required ${releaseDir}/${file}`);
}
