import { checkNativeApiSensor } from '@evidence/sensors';
import {
  acceptanceReviewOf,
  projectAcceptanceTests,
  projectCompiledExample,
} from '@evidence/acceptance-compiler';
import { fuzzReadinessOf } from '@evidence/api/delivery';
import {
  LiveDeliveryInputSchema,
  type LiveDeliveryInput,
  type LiveDeliveryPreview,
  type DeliverySyncStatus,
} from '@evidence/desktop-contracts/delivery';
import path from 'node:path';

import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';

import {
  bindStoryFlowsToRoutes,
  buildDelivery,
  projectContractFlows,
  projectDomainContexts,
  projectDeliveryTopologySummary,
  readPublishedContract,
  projectCandidateReviewRoutes,
  type DeliveryPlan,
  type DeliverySyncResult,
} from '@evidence/api';

/**
 * Turning a project's model into the documents a delivery hand-off consists of.
 *
 * Live previews show the authoring revision; saved MCP hand-offs read disk.
 * Automatic draft delivery writes a single validated contract.
 */

export function savedDeliveryStatus(
  plan: DeliveryPlan,
  result: DeliverySyncResult,
): DeliverySyncStatus {
  const issues = plan.issues.map(({ message }) => message);
  return result.status === 'blocked'
    ? { kind: 'blocked', error: issues.join('；') }
    : { kind: 'synced', directory: result.directory, issues };
}

export function parseLiveDeliveryInput(input: unknown): LiveDeliveryInput {
  const parsed = LiveDeliveryInputSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.path[0];
    throw new Error(
      first === 'document' || first === 'baseDocument'
        ? '无效的模型快照。'
        : '无效的 API 预览请求。',
    );
  }
  if (!path.isAbsolute(parsed.data.rootPath))
    throw new Error('无效的 API 预览请求。');
  return parsed.data;
}

export const livePreviewOf = async (
  request: LiveDeliveryInput,
): Promise<LiveDeliveryPreview> => {
  const input = parseLiveDeliveryInput(request);
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(input.rootPath),
  );
  const candidate = buildDelivery(input.document, delivery, () => false);
  const compiled = projectAcceptanceTests(
    input.document,
    candidate.routes,
    undefined,
    candidate.openapi,
    {
      delivery: candidate,
      execution: { auth: delivery.auth, acceptance },
      readinessOnly: true,
      isolatePrefixes: true,
    },
  );
  const outcome = await checkNativeApiSensor({
    currentDocument: input.document,
    publishedContract: readPublishedContract(input.rootPath),
    policy: delivery,
    baseDocument: input.baseDocument,
    includeExample: compiled ? projectCompiledExample(compiled) : () => false,
  });
  const diff = outcome.diff;
  const { graph, snapshot } = outcome;
  const review = acceptanceReviewOf(
    input.document,
    snapshot.routes,
    snapshot.openapi,
    snapshot,
    { auth: delivery.auth, acceptance },
  );
  // An incomplete draft can still expose the valid prefixes of its business stories.
  const previews = review.flows.length ? review.flows : compiled.flows;
  const candidateRoutes = projectCandidateReviewRoutes(
    graph,
    snapshot,
    outcome.uncoveredCapabilities,
  );

  return {
    revision: input.revision,
    modelDigest: outcome.snapshot.digests.model,
    baseModelDigest: diff?.baseModelDigest ?? null,
    changeLog: diff?.changelog ?? '当前模型与会话基线无法比较。',
    issues: outcome.issues,
    preview: {
      ...projectDeliveryTopologySummary(outcome.snapshot),
      network: outcome.snapshot.network,
      negativeDefenses: review.negativeDefenses,
      fuzzReadiness: fuzzReadinessOf(outcome.snapshot.openapi),
    },
    openapi: outcome.snapshot.openapi,
    diff,
    apiSummary: outcome.summary,
    domainContexts: projectDomainContexts(graph),
    contractFlows: projectContractFlows(graph),
    storyReadiness: compiled?.storyReadiness ?? [],
    acceptanceFlows: previews.map(({ id, steps }) => ({
      id,
      steps: steps.map(
        ({ ref, route, status, navigation, inputs, assertions, captures }) => ({
          ref,
          method: route.method,
          path: route.path,
          status,
          navigation,
          inputs,
          assertions,
          captures,
        }),
      ),
    })),
    storyFlows: bindStoryFlowsToRoutes(input.document, candidateRoutes).map(
      ({ fixtures, steps, inputEntities: _inputEntities, ...flow }) => ({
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
    candidateRoutes,
    uncoveredCapabilities: candidateRoutes.filter(
      (r) => !r.activatedByStories.length,
    ),
    reviewRoutes: candidateRoutes.filter((r) => r.activatedByStories.length),
  };
};
