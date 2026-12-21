import {
  acceptancePlanDigest,
  createExtensionRegistry,
  readCompiledAcceptancePlan,
  consumeAcceptancePlan,
  AcceptancePlanError,
  requireDefaultProduct,
  validateAcceptancePlan,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type CompiledAcceptancePlan,
  type ExtensionDescriptor,
  type ExtensionConformance,
  type Projector,
  type Validator,
  type ImplementationContext,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler';
import {
  assembleImplementationArtifacts,
  implementationAssetsValidator,
  implementationSliceProjector,
  validateImplementationArtifacts,
  verificationDigestForImplementation,
  type ImplementationArtifactReader,
  type ImplementationPublicationInput,
} from './implementationArtifacts.js';
import { equalJsonData } from '@evidence/schema';
import { brunoProjectionOf } from './renderers/bruno/brunoProjection.js';
import { layoutBrunoFlows } from './renderers/bruno/brunoLayout.js';
import {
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
interface AcceptanceExtensions {
  projectors: readonly Projector<never, unknown>[];
  validators: readonly Validator<never>[];
  conformance: readonly ExtensionConformance[];
}

const registrations: AcceptanceExtensions = {
  projectors: [implementationSliceProjector, brunoProjector],
  validators: [implementationAssetsValidator, nativeAcceptanceValidator],
  conformance: acceptanceExtensionConformance,
};

function requireDefaultExtensions(descriptors: readonly ExtensionDescriptor[]) {
  const byId = new Map(
    descriptors.map((descriptor) => [descriptor.id, descriptor]),
  );
  for (const product of [
    requireDefaultProduct(
      'export',
      'bruno.collection',
      brunoProjector.descriptor.id,
    ),
    requireDefaultProduct(
      'export',
      'bruno.handoff',
      brunoProjector.descriptor.id,
    ),
    requireDefaultProduct(
      'export',
      'implementation.slices',
      implementationSliceProjector.descriptor.id,
      undefined,
      implementationSliceProjector.descriptor.implementationVersion,
    ),
    requireDefaultProduct(
      'verify',
      'verify.acceptance',
      nativeAcceptanceValidator.descriptor.id,
    ),
    requireDefaultProduct(
      'verify',
      'verify.implementation-assets',
      implementationAssetsValidator.descriptor.id,
    ),
  ]) {
    const { extension, implementation, output } = product;
    const descriptor = byId.get(implementation.id);
    if (!descriptor)
      throw new Error(
        `DEFAULT_PRODUCT_REGISTRATION: ${product.id} requires ${implementation.id}`,
      );
    if (
      !extension ||
      descriptor.implementationVersion !== implementation.version ||
      descriptor.kind !== extension.kind ||
      descriptor.input.kind !== extension.input.kind ||
      !descriptor.input.versions.includes(extension.input.version) ||
      descriptor.output.kind !== output.kind ||
      descriptor.output.version !== output.version ||
      descriptor.requiresAuthorization !== extension.authorized ||
      extension.capabilities.some(
        (capability) => !descriptor.capabilities.includes(capability),
      ) ||
      extension.outputPaths.some(
        (path) => !descriptor.outputPaths.includes(path),
      ) ||
      extension.dependencies.some((id) => !descriptor.dependencies.includes(id))
    )
      throw new Error(
        `DEFAULT_PRODUCT_DESCRIPTOR: ${product.id} disagrees with ${implementation.id}`,
      );
  }
}

export function composeAcceptanceExtensions({
  projectors,
  validators,
  conformance,
}: AcceptanceExtensions = registrations) {
  requireDefaultExtensions(
    [...projectors, ...validators].map(({ descriptor }) => descriptor),
  );
  return createExtensionRegistry({ projectors, validators, conformance });
}

export const acceptanceExtensionRegistry = composeAcceptanceExtensions();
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
  const { plan, suite } =
    input && typeof input === 'object' && 'plan' in input
      ? readCompiledAcceptancePlan(input)
      : consumeAcceptancePlan(input, expectedSource);
  if (expectedSource && !equalJsonData(expectedSource, plan.source))
    throw new AcceptancePlanError(
      'SNAPSHOT',
      'Bruno input does not match the plan source',
    );
  const result = acceptanceExtensionRegistry.projectSync<ProjectionResult>(
    brunoProjector.descriptor.id,
    { plan: 'plan' in input ? input : plan, delivery },
    brunoOptions(plan, ['bruno.collection', 'bruno.occurrence-binding']),
  ).output;
  return {
    plan,
    suite,
    result,
    layout: layoutBrunoFlows(brunoProjectionOf(suite).flows),
  };
}

export function projectImplementationArtifacts(
  input: ImplementationPublicationInput,
  tool?: ProjectionResult,
) {
  return assembleImplementationArtifacts(
    acceptanceExtensionRegistry,
    input,
    tool,
  );
}

export function projectImplementationVerificationDigest(
  plan: AcceptancePlan,
  delivery: ImplementationPublicationInput['delivery'],
  context: ImplementationContext,
  slice: ImplementationSlice,
): string {
  return verificationDigestForImplementation(
    acceptanceExtensionRegistry,
    plan,
    delivery,
    context,
    slice,
  );
}

export function verifyImplementationArtifacts(
  input: ImplementationPublicationInput,
  reader: ImplementationArtifactReader,
) {
  return validateImplementationArtifacts(
    acceptanceExtensionRegistry,
    input,
    reader,
  );
}
