import { checkNativeApiSensor } from '@evidence-poc/evidence-agent-sensors';
import { negativeDeliveryPreviewOf } from '@evidence-poc/desktop-services';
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
  signingContextsOf,
  isParticipantEntity,
  type ContextEntityAST,
} from '@evidence-poc/evidence-schema';
import path from 'node:path';
import {
  readDeliverySelection,
  readWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';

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
    contexts: bundle.contexts.map((context) => ({
      id: context.id,
      name: context.name,
      kind: context.kind,
      routePrefixes: [...context.routePrefixes],
      routes: [...context.routes],
      supplies: [...context.supplies],
      consumes: [...context.consumes],
      notes: context.notes,
      routeCount: context.routes.length,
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

function signingContractContexts(
  graph: DomainGraph,
  channel: ContextEntityAST,
): string[] {
  const contexts = new Set<string>();
  for (const evidence of graph.entitiesInContext(channel.id)) {
    if (evidence.kind !== 'proposal' && evidence.kind !== 'rfp') continue;
    for (const edge of graph.incoming(evidence.id)) {
      const signing = signingContextsOf(edge, graph.getEntity);
      if (signing) contexts.add(signing.contractContextId);
    }
  }
  return [...contexts].sort();
}

function contractFlowsOf(graph: DomainGraph): DeliveryContractFlowMeta[] {
  const channelsByContract = new Map<string, string[]>();
  for (const channel of graph.entities()) {
    if (channel.category !== 'context' || channel.kind !== 'pre_contract')
      continue;
    for (const owner of signingContractContexts(graph, channel)) {
      const channels = channelsByContract.get(owner) ?? [];
      channels.push(channel.id);
      channelsByContract.set(owner, channels);
    }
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
  hypermediaFormat = readWorkspaceConfig(input.rootPath).delivery
    ?.hypermediaFormat,
): Promise<LiveDeliveryPreview> => {
  validateLiveDeliveryInput(input);
  const outcome = await checkNativeApiSensor({
    currentDocument: input.document,
    selection,
    baseSelection: input.baseSelection,
    publishedContract: readPublishedContract(input.rootPath),
    hypermediaFormat,
    baseDocument: input.baseDocument,
  });
  const diff = outcome.diff;
  const { hypermedia, affordances } = outcome.snapshot;
  const format = outcome.snapshot.hypermediaFormat;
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
          format,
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
    preview: {
      ...previewOf(outcome.snapshot),
      network: outcome.snapshot.network,
      ...negativeDeliveryPreviewOf(
        input.document,
        outcome.snapshot.routes,
        outcome.snapshot.openapi,
      ),
    },
    hypermediaFormat: format,
    openapi: outcome.snapshot.openapi,
    diff,
    apiSummary: outcome.summary,
    domainContexts: domainContextsOf(graph),
    contractFlows: contractFlowsOf(graph),
    storyFlows: bindStoryFlowsToRoutes(input.document, candidateRoutes).map(
      ({ fixtures, steps, ...flow }) => ({
        ...flow,
        domainSeedEntityRefs: [
          ...new Set(fixtures.map(({ workObjectRef }) => workObjectRef)),
        ],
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
