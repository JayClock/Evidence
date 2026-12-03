import { checkNativeApiSensor } from '@evidence-poc/evidence-agent-sensors';
import type { DeliveryPreview } from '@evidence-poc/desktop-contracts/projects';
import type {
  DeliveryContractFlowMeta,
  DeliveryDomainContextMeta,
  LiveDeliveryInput,
  LiveDeliveryPreview,
  ContextDeliveryStatus,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  createDomainGraph,
  orderContractContexts,
  type DomainGraph,
} from '@evidence-poc/evidence-model-core';
import {
  domainHierarchy,
  isContextEntity,
  isContractContext,
  isContractEntity,
  isParticipantEntity,
  type ContextEntityAST,
} from '@evidence-poc/evidence-schema';
import path from 'node:path';
import { readDeliverySelection } from '@evidence-poc/evidence-model-io';

import {
  bindStoryFlowsToRoutes,
  allowedCallerRoleRefs,
  readPublishedContract,
  reviewExamplesOf,
  type DeliveryBundle,
  type ContextDeliveryPlan,
  type ContextSyncResult,
} from '@evidence-poc/evidence-api';

/**
 * Turning a project's model into the documents a delivery hand-off consists of.
 *
 * Live previews show the authoring revision; saved MCP hand-offs read disk.
 * Automatic draft delivery writes a separate, validated subset.
 */

export const previewOf = (bundle: DeliveryBundle): DeliveryPreview => {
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
      routeCount: service.routes.length,
    })),
    links: bundle.links.map((link) => ({ ...link })),
    limitations: [...bundle.limitations],
  };
};

export function savedDeliveryStatus(
  plan: ContextDeliveryPlan,
  result: ContextSyncResult,
): ContextDeliveryStatus {
  return {
    kind: 'synced',
    directory: result.directory,
    synced: result.synced,
    blocked: result.blocked,
    contexts: plan.contexts.map(({ contextId, status, issues }) => ({
      contextId,
      status: status === 'ready' ? 'synced' : status,
      issues: issues.map((issue) => issue.message),
    })),
  };
}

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

function domainContextsOf(graph: DomainGraph): DeliveryDomainContextMeta[] {
  return graph
    .entities()
    .filter(isContextEntity)
    .filter(({ kind }) => kind === 'domain')
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((context) => {
      const { roots, parents } = domainHierarchy(graph.document, context);
      const parentByRef = new Map<string, string>();
      const childrenByRef = new Map<string, string[]>();
      for (const [child, candidates] of parents) {
        const [parent] = candidates;
        if (candidates.size !== 1 || parent === undefined) continue;
        parentByRef.set(child, parent);
        const children = childrenByRef.get(parent) ?? [];
        children.push(child);
        childrenByRef.set(parent, children);
      }
      const rootByRef = new Map(roots.map(({ id }) => [id, id]));
      for (const [ref, root] of rootByRef) {
        for (const child of childrenByRef.get(ref) ?? []) {
          if (!rootByRef.has(child)) rootByRef.set(child, root);
        }
      }
      const resources = graph
        .entitiesInContext(context.id)
        .filter(isParticipantEntity)
        .sort((a, b) => a.id.localeCompare(b.id))
        .map(({ id, kind, label }) => {
          const root = rootByRef.get(id);
          const related = new Set<string>();
          if (root !== undefined) {
            for (const edge of graph.outgoing(id)) {
              if (edge.kind !== 'references') continue;
              const targetRoot = rootByRef.get(edge.targetRef);
              if (targetRoot !== undefined && targetRoot !== root)
                related.add(edge.targetRef);
            }
          }
          return {
            entityRef: id,
            label,
            entityKind: kind,
            parentEntityRef: parentByRef.get(id) ?? null,
            relatedEntityRefs: [...related].sort(),
          };
        });
      return { contextId: context.id, label: context.label, resources };
    });
}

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
  selection = readDeliverySelection(input.rootPath),
): Promise<LiveDeliveryPreview> => {
  validateLiveDeliveryInput(input);
  const outcome = await checkNativeApiSensor({
    currentDocument: input.document,
    selection,
    baseSelection: input.baseSelection,
    publishedContract: readPublishedContract(input.rootPath),
    baseDocument: input.baseDocument,
  });
  const diff = outcome.diff;
  const { hypermedia, affordances, hypermediaFormat } = outcome.snapshot;
  const graph = createDomainGraph(input.document);
  const candidateRoutes = outcome.candidateRoutes.map(
    ({ route, locked, selected }) => {
      const entity = graph.getEntity(route.entityRef);
      const anchorEntityRef =
        entity?.category === 'evidence' &&
        (entity.kind === 'rfp' || entity.kind === 'proposal')
          ? entity.anchorRef
          : undefined;
      return {
        ...route,
        locked,
        selected,
        allowedRoleLabels: [
          ...new Set(
            allowedCallerRoleRefs(route).map(
              (ref) => graph.getEntity(ref)?.label ?? ref,
            ),
          ),
        ],
        entityLabel: entity?.label ?? route.entityRef,
        ...(entity?.category === 'evidence' && { evidenceKind: entity.kind }),
        ...(anchorEntityRef !== undefined && {
          anchorEntityRef,
          anchorEntityLabel:
            graph.getEntity(anchorEntityRef)?.label ?? anchorEntityRef,
        }),
        examples: reviewExamplesOf(
          route,
          { links: hypermedia, affordances },
          hypermediaFormat,
        ),
      };
    },
  );

  return {
    revision: input.revision,
    modelDigest: outcome.snapshot.digests.model,
    baseModelDigest: diff?.baseModelDigest ?? null,
    changeLog: diff?.changelog ?? '当前模型与会话基线无法比较。',
    issues: outcome.issues,
    preview: previewOf(outcome.snapshot),
    openapi: outcome.snapshot.openapi,
    diff,
    apiSummary: outcome.summary,
    domainContexts: domainContextsOf(graph),
    contractFlows: contractFlowsOf(graph),
    storyFlows: bindStoryFlowsToRoutes(input.document, candidateRoutes).map(
      ({ fixtures, steps, ...flow }) => ({
        ...flow,
        fixtures: fixtures.map(({ ref, route }) => ({
          ref,
          routeId: route?.id ?? null,
        })),
        steps: steps.map(({ route, source: _source, ...step }) => ({
          ...step,
          routeId: route?.id ?? null,
        })),
      }),
    ),
    selection,
    candidateRoutes,
    reviewRoutes: candidateRoutes.filter((route) => route.selected),
    hypermedia: [
      ...hypermedia.map(({ sourceRouteId, targetRouteId, rel, href }) => ({
        fromRouteId: sourceRouteId,
        toRouteId: targetRouteId,
        rel,
        href,
        method: 'GET' as const,
      })),
      ...affordances.map(
        ({ sourceRouteId, targetRouteId, rel, target, breachBranch }) => ({
          fromRouteId: sourceRouteId,
          toRouteId: targetRouteId,
          rel,
          href: target,
          method: 'POST' as const,
          ...(breachBranch ? { breachBranch } : {}),
        }),
      ),
    ],
  };
};
