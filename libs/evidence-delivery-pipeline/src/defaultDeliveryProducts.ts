import {
  bindDefaultProduct,
  requireProductOutputs,
  resolveDefaultProducts,
  type ExportProduct,
} from '@evidence/acceptance-compiler';
import {
  WORKSPACE_RELATIVE_PATHS,
  type WorkspaceDeliveryConfig,
} from '@evidence/model-io';
import {
  githubActionsProjector,
  type WorkflowRenderOptions,
} from './githubActionsProjector.js';

type Files = Readonly<Record<string, string>>;

const current = resolveDefaultProducts('export').filter(
  ({ availability }) => availability === 'current',
);

export function resolveExportProducts({
  openapi,
  tests,
  agentsMd,
  githubWorkflows,
  autoSyncWithoutStories = false,
  development,
}: {
  openapi?: boolean;
  tests?: boolean;
  agentsMd: boolean;
  githubWorkflows: boolean;
  autoSyncWithoutStories?: boolean;
  development?: WorkspaceDeliveryConfig['development'];
}) {
  const release = openapi ?? !tests;
  const acceptance = tests ?? (!openapi && !autoSyncWithoutStories);
  const typescript = release && !!development?.types?.length;
  const scenarios = release && acceptance && !!development?.mock?.length;
  const scopes = {
    openapi: release,
    tests: acceptance,
    typescript,
    scenarios,
    msw: scenarios && !!development?.mock?.includes('msw'),
    development: typescript || scenarios,
    navigation: false,
    agents: false,
    github: githubWorkflows,
  };
  scopes.navigation = scopes.openapi || scopes.tests;
  scopes.agents = scopes.navigation && agentsMd;
  const products = current.filter(({ scope }) => scopes[scope]);
  const selected = new Set(products.map(({ id }) => id));
  for (const { id, requires } of products)
    for (const dependency of requires)
      if (!selected.has(dependency))
        throw new Error(
          `DEFAULT_PRODUCT_DEPENDENCY: ${id} requires ${dependency}`,
        );
  return { ...scopes, products };
}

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
