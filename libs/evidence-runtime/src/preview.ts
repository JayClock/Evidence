import { bindReadStories } from '@evidence/api/delivery';
import { checkNativeApiSensor } from '@evidence/sensors';
import {
  acceptanceReviewOf,
  projectAcceptanceTests,
  projectCompiledExample,
} from '@evidence/acceptance-compiler';
import { fuzzReadinessOf } from '@evidence/api/delivery';
import type { DomainModelDocument } from '@evidence/schema';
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
} from '@evidence/api';

export async function previewDelivery(input: {
  document: DomainModelDocument;
  baseDocument: DomainModelDocument;
  rootPath: string;
  revision: number;
}) {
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

  const { bindings } = bindReadStories(input.document, candidate.routes);
  const readBindings = Array.from(bindings, ([ref, route]) => ({
    ref,
    routeId: route.id,
    contextRef: route.contextRef,
    allowedPartyRoleRefs: route.allowedPartyRoleRefs,
  }));
  return {
    readBindings,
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
        ({
          ref,
          route,
          status,
          navigation,
          inputs,
          assertions,
          captures,
          parameters,
        }) => ({
          ref,
          method: route.method,
          path: route.path,
          status,
          navigation,
          inputs,
          assertions,
          captures,
          parameters,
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
}
