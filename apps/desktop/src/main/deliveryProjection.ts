import { checkNativeApiSensor } from '@evidence-poc/evidence-agent-sensors';
import type { DeliveryPreview } from '@evidence-poc/desktop-contracts/projects';
import type {
  DeliveryContractFlowMeta,
  LiveDeliveryArtifact,
  LiveDeliveryInput,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  createDomainGraph,
  orderContractContexts,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  isContractContext,
  isContractEntity,
  type ContextEntityAST,
} from '@evidence-poc/evidence-schema';
import path from 'node:path';

import {
  allowedCallerRoleRefs,
  bindStoryFlowsToRoutes,
  deliveryFilesOf,
  reviewExamplesOf,
  type DeliveryBundle,
} from '@evidence-poc/evidence-api';

/**
 * Turning a project's model into the documents a delivery hand-off consists of.
 *
 * Live previews show the authoring revision; saved MCP hand-offs read disk.
 * Automatic draft delivery writes a separate, validated subset.
 */

/**
 * The preview the hub renders.
 *
 * It counts routes per service because that is the number a reader checks first:
 * a service with no route exists in the topology but answers nothing, and the hub
 * should show that rather than hide it behind a tidy table.
 */
export const previewOf = (bundle: DeliveryBundle): DeliveryPreview => {
  const countByService = new Map<string, number>();

  for (const route of bundle.routes) {
    countByService.set(
      route.serviceId,
      (countByService.get(route.serviceId) ?? 0) + 1,
    );
  }

  return {
    modelId: bundle.modelId,
    modelName: bundle.modelName,
    modelVersion: bundle.modelVersion,
    services: bundle.services.map((service) => ({
      id: service.id,
      name: service.name,
      kind: service.kind,
      contextRef: service.contextRef,
      routePrefixes: [...service.routePrefixes],
      routes: [...service.routes],
      supplies: [...service.supplies],
      consumes: [...service.consumes],
      notes: service.notes,
      routeCount: countByService.get(service.id) ?? 0,
    })),
    links: bundle.links.map((link) => ({ ...link })),
    limitations: [...bundle.limitations],
  };
};

/** Validates the transport envelope without treating an incomplete model as released. */
export const validateLiveDeliveryInput = (input: LiveDeliveryInput): void => {
  if (
    !input ||
    typeof input.rootPath !== 'string' ||
    !path.isAbsolute(input.rootPath) ||
    !Number.isSafeInteger(input.revision) ||
    input.revision < 0
  ) {
    throw new Error('无效的 API 预览请求。');
  }
  for (const document of [input.document, input.baseDocument]) {
    if (
      !document?.manifest ||
      !Array.isArray(document.entities) ||
      !Array.isArray(document.relationships) ||
      !Array.isArray(document.rules) ||
      !Array.isArray(document.stories)
    ) {
      throw new Error('无效的模型快照。');
    }
  }
};

type DraftMetadata = Pick<
  LiveDeliveryPreview,
  'modelDigest' | 'baseModelDigest' | 'issues' | 'changeLog'
>;

/** Authoring-only artifacts; the autosync gateway can be a strict subset. */
const draftFilesOf = (
  bundle: DeliveryBundle,
  metadata: DraftMetadata,
): LiveDeliveryArtifact[] => [
  ...deliveryFilesOf(bundle),
  { path: 'api-changes.md', content: metadata.changeLog },
  {
    path: 'draft-status.json',
    content: JSON.stringify(
      {
        mode: 'draft',
        releaseAuthorized: false,
        modelDigest: metadata.modelDigest,
        baseModelDigest: metadata.baseModelDigest,
        issues: metadata.issues,
      },
      null,
      2,
    ),
  },
];

function signingContractContext(
  graph: DomainGraph,
  channel: ContextEntityAST,
): string | undefined {
  const parent =
    channel.parentContextRef && graph.getEntity(channel.parentContextRef);
  if (parent && isContractContext(parent)) return parent.id;

  // A draft can already link a proposal to its agreement before declaring the parent.
  const candidates = new Set<string>();
  for (const proposal of graph.entitiesInContext(channel.id)) {
    if (proposal.category !== 'evidence' || proposal.kind !== 'proposal')
      continue;
    for (const edge of [
      ...graph.incoming(proposal.id),
      ...graph.outgoing(proposal.id),
    ]) {
      if (edge.kind !== 'references') continue;
      const contract = graph.getEntity(
        edge.targetRef === proposal.id ? edge.sourceRef : edge.targetRef,
      );
      if (
        isContractEntity(contract) &&
        contract.contextRef &&
        isContractContext(graph.getEntity(contract.contextRef))
      ) {
        candidates.add(contract.contextRef);
      }
    }
  }
  return candidates.size === 1 ? candidates.values().next().value : undefined;
}

function contractFlowsOf(graph: DomainGraph): DeliveryContractFlowMeta[] {
  const channelsByContract = new Map<string, string[]>();
  for (const channel of graph.entities()) {
    if (channel.category !== 'context' || channel.kind !== 'pre_contract')
      continue;
    const owner = signingContractContext(graph, channel);
    if (owner === undefined) continue;
    const channels = channelsByContract.get(owner) ?? [];
    channels.push(channel.id);
    channelsByContract.set(owner, channels);
  }
  return orderContractContexts(graph).map((flow) => ({
    ...flow,
    preContractContextIds: (
      channelsByContract.get(flow.contextId) ?? []
    ).sort(),
  }));
}

export const livePreviewOf = async (
  input: LiveDeliveryInput,
  includeArtifacts = input?.includeArtifacts === true,
): Promise<LiveDeliveryPreview> => {
  validateLiveDeliveryInput(input);
  const outcome = await checkNativeApiSensor({
    currentDocument: input.document,
    baseDocument: input.baseDocument,
  });
  const diff = outcome.diff;
  const { routes, hypermedia } = outcome.snapshot;
  const graph = createDomainGraph(input.document);
  const metadata = {
    modelDigest: outcome.snapshot.digests.model,
    baseModelDigest: diff?.baseModelDigest ?? null,
    changeLog: diff?.changelog ?? '当前模型与会话基线无法比较。',
    issues: outcome.issues,
  };
  return {
    revision: input.revision,
    ...metadata,
    preview: previewOf(outcome.snapshot),
    openapi: outcome.snapshot.openapi,
    ...(includeArtifacts
      ? { artifacts: draftFilesOf(outcome.snapshot, metadata) }
      : {}),
    diff,
    apiSummary: outcome.summary,
    contractFlows: contractFlowsOf(graph),
    storyFlows: bindStoryFlowsToRoutes(input.document, routes).map((flow) => ({
      ...flow,
      steps: flow.steps.map(({ route, source: _source, ...step }) => ({
        ...step,
        routeId: route?.id ?? null,
      })),
    })),
    reviewRoutes: routes.map((route) => ({
      ...route,
      entityLabel: graph.getEntity(route.entityRef)?.label ?? route.entityRef,
      examples: reviewExamplesOf(route, hypermedia),
    })),
    hypermedia: hypermedia.map(
      ({ sourceRouteId, targetRouteId, rel, href, method, breachBranch }) => ({
        fromRouteId: sourceRouteId,
        toRouteId: targetRouteId,
        rel,
        href,
        method,
        ...(breachBranch ? { breachBranch } : {}),
      }),
    ),
    bindings: routes.map((route) => ({
      id: route.id,
      entityRef: route.entityRef,
      method: route.method,
      path: route.path,
      roleRefs: allowedCallerRoleRefs(route),
      exposure: route.exposure,
      fields: route.outputFields,
    })),
  };
};
