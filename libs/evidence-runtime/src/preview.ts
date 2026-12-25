import { setImmediate } from 'node:timers/promises';
import { analyzeStoryFlows, type StoryIndex } from '@evidence/model-core';
import { bindReadStories } from '@evidence/api/delivery';
import { checkNativeApiSensor } from '@evidence/sensors';
import {
  acceptanceOccurrenceOf,
  acceptanceReviewOf,
  projectAcceptanceTests,
  projectCompiledExample,
  type AcceptanceStepOrigin,
} from '@evidence/acceptance-compiler';
import { fuzzReadinessOf } from '@evidence/api/delivery';
import { canonicalStepRef, type DomainModelDocument } from '@evidence/schema';
import {
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  type ResolvedWorkspaceConfig,
} from '@evidence/model-io';

import {
  bindStoryFlowsToRoutes,
  buildDelivery,
  projectContractFlows,
  projectDomainContexts,
  projectDeliveryTopologySummary,
  assertOpenApiContract,
  readPublishedOpenApi,
  projectCandidateReviewRoutes,
} from '@evidence/api';

export interface PreviewInput {
  document: DomainModelDocument;
  baseDocument: DomainModelDocument;
  rootPath: string;
  revision: number;
}

/** Capture the disk inputs once, including the verified published digest. */
export function previewSources(root: string) {
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
  let publishedContract: Record<string, unknown> | undefined;
  let digest: string | undefined;
  let baselineError: string | undefined;
  try {
    const published = readPublishedOpenApi(root);
    publishedContract = published?.document;
    digest = published?.digest;
  } catch (error) {
    baselineError = error instanceof Error ? error.message : String(error);
  }
  return { delivery, acceptance, publishedContract, digest, baselineError };
}

export function projectDraftStoryInputs(
  document: DomainModelDocument,
  {
    delivery,
    acceptance,
  }: Pick<ResolvedWorkspaceConfig, 'delivery' | 'acceptance'>,
) {
  const candidate = buildDelivery(document, delivery, () => false);
  const compiled = projectAcceptanceTests(
    document,
    candidate.routes,
    undefined,
    candidate.openapi,
    {
      delivery: candidate,
      execution: { auth: delivery.auth, acceptance },
      readinessOnly: true,
      isolatePrefixes: true,
      includeStoryStateChanges: true,
    },
  );
  return { candidate, compiled };
}

export async function previewDelivery(
  input: PreviewInput,
  sources = previewSources(input.rootPath),
  index?: StoryIndex,
  signal?: AbortSignal,
) {
  const { delivery, acceptance } = sources;
  const { candidate, compiled } = projectDraftStoryInputs(
    input.document,
    sources,
  );
  if (signal) await setImmediate(undefined, { signal });
  let { publishedContract, baselineError } = sources;
  try {
    if (publishedContract) await assertOpenApiContract(publishedContract);
  } catch (error) {
    baselineError = error instanceof Error ? error.message : String(error);
    publishedContract = undefined;
  }
  signal?.throwIfAborted();
  const outcome = await checkNativeApiSensor({
    currentDocument: input.document,
    publishedContract,
    policy: delivery,
    baseDocument: baselineError ? undefined : input.baseDocument,
    includeExample: compiled ? projectCompiledExample(compiled) : () => false,
  });
  if (signal) await setImmediate(undefined, { signal });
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
  const readBindings = input.document.readStories.flatMap(
    ({ id: storyId, steps }) =>
      steps.flatMap(({ id: stepId }) => {
        const ref = canonicalStepRef(storyId, stepId);
        const route = bindings.get(ref);
        return route
          ? [
              {
                ref,
                storyId,
                stepId,
                routeId: route.id,
                contextRef: route.contextRef,
                allowedPartyRoleRefs: route.allowedPartyRoleRefs,
              },
            ]
          : [];
      }),
  );
  return {
    readBindings,
    revision: input.revision,
    modelDigest: outcome.snapshot.digests.model,
    baseModelDigest: diff?.baseModelDigest ?? null,
    changeLog:
      diff?.changelog ?? baselineError ?? '当前模型与会话基线无法比较。',
    issues: baselineError
      ? [
          ...outcome.issues,
          {
            issueId: 'audit_api:OPENAPI_BASELINE_BLOCKED',
            source: 'audit_api' as const,
            severity: 'block' as const,
            code: 'OPENAPI_BASELINE_BLOCKED',
            message: baselineError,
          },
        ]
      : outcome.issues,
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
    storyReadiness: compiled.storyReadiness,
    storyAnalysis: analyzeStoryFlows(
      input.document,
      compiled.storyReadiness,
      index,
    ),
    acceptanceCompilation: review.state,
    acceptanceFlows: previews.map(({ id, origin, steps }) => ({
      id,
      steps: (origin === 'authored'
        ? steps
        : steps.filter(({ provenance }) => provenance?.purpose === 'negative')
      ).map((step) => {
        const {
          ref,
          route,
          status,
          navigation,
          inputs,
          assertions,
          captures,
          parameters,
        } = step;
        const provenance: AcceptanceStepOrigin | undefined = step.provenance;
        return {
          ref,
          occurrence: acceptanceOccurrenceOf(
            id,
            step,
            origin === 'authored' ? undefined : id,
          ),
          method: route.method,
          path: route.path,
          status,
          navigation,
          inputs,
          assertions,
          captures,
          parameters,
          ...(provenance && { provenance }),
        };
      }),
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
