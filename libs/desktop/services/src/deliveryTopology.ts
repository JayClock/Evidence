import type { DeliveryPreview } from '@evidence-poc/desktop-contracts/projects';
import type { DeliveryBundle } from '@evidence-poc/evidence-api';
import type { McpContextTopology } from '@evidence-poc/evidence-mcp';

/** The authoring and MCP views share the same projected topology. */
export const deliveryPreviewOf = (bundle: DeliveryBundle): DeliveryPreview => ({
  modelId: bundle.modelId,
  modelName: bundle.modelName,
  modelVersion: bundle.modelVersion,
  contexts: bundle.contexts.map(
    ({ rootRefs: _roots, evidenceRefs: _evidence, ...context }) => ({
      ...context,
      routePrefixes: [...context.routePrefixes],
      routes: [...context.routes],
      supplies: [...context.supplies],
      consumes: [...context.consumes],
      routeCount: context.routes.length,
    }),
  ),
  links: bundle.links.map((link) => ({ ...link })),
  limitations: [...bundle.limitations],
});

export const mcpDeliveryTopologyOf = (
  bundle: DeliveryBundle,
): McpContextTopology => {
  const preview = deliveryPreviewOf(bundle);
  return {
    ...preview,
    contexts: preview.contexts.map(({ notes: _notes, ...context }) => context),
    links: preview.links.map(({ id: _id, viaRef: _via, ...link }) => link),
  };
};
