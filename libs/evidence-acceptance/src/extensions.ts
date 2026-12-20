import {
  acceptancePlanDigest,
  createExtensionRegistry,
  readCompiledAcceptancePlan,
  validateAcceptancePlan,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type CompiledAcceptancePlan,
  type ImplementationContextInput,
} from '@evidence/acceptance-compiler';
import {
  assembleImplementationArtifacts,
  implementationAssetsValidator,
  implementationSliceProjector,
  validateImplementationArtifacts,
  type ImplementationArtifactReader,
} from './implementationArtifacts.js';
import {
  brunoPlanProjector,
  brunoProjector,
  type BrunoDelivery,
  type BrunoPlanOutput,
  type BrunoRenderDelivery,
} from './renderers/bruno/brunoToolBinding.js';
import type { ProjectionResult } from './renderers/bruno/projectionResult.js';
import { nativeAcceptanceValidator } from './runner/acceptanceValidationReport.js';
import { acceptanceExtensionConformance } from './extensionConformance.js';

// The Playwright adapter receives the host's prepared observation callback.
// Composing or inspecting extensions never imports the HTTP engine.
export const acceptanceExtensionRegistry = createExtensionRegistry({
  projectors: [
    implementationSliceProjector,
    brunoProjector,
    brunoPlanProjector,
  ],
  validators: [implementationAssetsValidator, nativeAcceptanceValidator],
  conformance: acceptanceExtensionConformance,
});

export const registeredExtensions = acceptanceExtensionRegistry.descriptors;

function brunoOptions(
  plan: AcceptancePlan,
  requiredCapabilities: readonly string[],
) {
  const planDigest = acceptancePlanDigest(plan);
  return {
    input: {
      kind: 'AcceptancePlan',
      version: String(plan.schemaVersion),
      digest: planDigest,
    },
    provenance: {
      sourceDigest: plan.source.modelDigest,
      modelId: plan.source.modelId,
      sourceKind: plan.source.kind,
      planDigest,
    },
    requiredCapabilities,
    authorization: { allowed: true, scope: 'acceptance-export' },
  };
}

export function projectBrunoImplementation(
  input: unknown,
  delivery: BrunoDelivery,
  expectedSource?: AcceptancePlanSource,
): ProjectionResult {
  const plan = validateAcceptancePlan(input, expectedSource);
  return acceptanceExtensionRegistry.projectSync<ProjectionResult>(
    'bruno',
    { plan, delivery },
    brunoOptions(plan, ['bruno.collection', 'bruno.occurrence-binding']),
  ).output;
}

export function renderBrunoPlan(
  input: AcceptancePlan | CompiledAcceptancePlan,
  delivery?: BrunoRenderDelivery,
  expectedSource?: AcceptancePlanSource,
): BrunoPlanOutput {
  const plan =
    input && typeof input === 'object' && 'plan' in input
      ? readCompiledAcceptancePlan(input).plan
      : validateAcceptancePlan(input, expectedSource);
  return acceptanceExtensionRegistry.projectSync<BrunoPlanOutput>(
    'bruno.plan',
    { input, delivery, expectedSource },
    brunoOptions(plan, ['bruno.collection']),
  ).output;
}

export function projectImplementationArtifacts(
  input: ImplementationContextInput,
  tool?: ProjectionResult,
) {
  return assembleImplementationArtifacts(
    acceptanceExtensionRegistry,
    input,
    tool,
  );
}

export function verifyImplementationArtifacts(
  input: ImplementationContextInput,
  reader: ImplementationArtifactReader,
) {
  return validateImplementationArtifacts(
    acceptanceExtensionRegistry,
    input,
    reader,
  );
}
