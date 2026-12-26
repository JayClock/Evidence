import type { WorkspaceDeliveryConfig } from '@evidence/delivery-contracts';
import { resolveDefaultProducts } from './defaultProducts.js';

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
