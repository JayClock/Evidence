import { checkNativeApiSensor } from '@evidence-poc/evidence-agent-sensors';
import { negativeDeliveryPreviewOf } from '@evidence-poc/desktop-services';
import type { DeliveryPreview } from '@evidence-poc/desktop-contracts/projects';
import type {
  LiveDeliveryInput,
  LiveDeliveryPreview,
  DeliverySyncStatus,
} from '@evidence-poc/desktop-contracts/delivery';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import path from 'node:path';
import {
  readDeliverySelection,
  readWorkspaceConfig,
} from '@evidence-poc/evidence-model-io';

import {
  bindStoryFlowsToRoutes,
  allowedCallerRoleRefs,
  projectContractFlows,
  projectDomainContexts,
  readPublishedContract,
  reviewExamplesOf,
  type DeliveryBundle,
  type DeliveryPlan,
  type DeliverySyncResult,
} from '@evidence-poc/evidence-api';

/**
 * Turning a project's model into the documents a delivery hand-off consists of.
 *
 * Live previews show the authoring revision; saved MCP hand-offs read disk.
 * Automatic draft delivery writes a single validated contract.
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
  plan: DeliveryPlan,
  result: DeliverySyncResult,
): DeliverySyncStatus {
  const issues = plan.issues.map(({ message }) => message);
  return result.status === 'blocked'
    ? { kind: 'blocked', error: issues.join('；') }
    : { kind: 'synced', directory: result.directory, issues };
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
        outcome.snapshot,
      ),
    },
    hypermediaFormat: format,
    openapi: outcome.snapshot.openapi,
    diff,
    apiSummary: outcome.summary,
    domainContexts: projectDomainContexts(graph),
    contractFlows: projectContractFlows(graph),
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
  };
};
