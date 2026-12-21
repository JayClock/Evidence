import type {
  AcceptancePlan,
  ExtensionRegistry,
  ImplementationContext,
  ImplementationContextInput,
} from '@evidence/acceptance-compiler';
import { digestBytes } from '@evidence/schema';
import { validateBrunoToolBinding } from './bruno/brunoToolBinding.js';
import { brunoSliceDigest } from './bruno/brunoSlices.js';
import {
  readProjectionResult,
  type ProjectionResult,
} from './bruno/projectionResult.js';

export function projectImplementationProducts(
  registry: ExtensionRegistry,
  plan: AcceptancePlan,
  delivery: ImplementationContextInput['delivery'],
  context: ImplementationContext,
  tool?: ProjectionResult,
) {
  const product = 'bruno.collection';
  const { planDigest } = context;
  const projected =
    tool ??
    registry.projectSync<ProjectionResult>(
      'bruno',
      { plan, delivery, context },
      {
        input: { kind: 'AcceptancePlan', digest: planDigest },
        provenance: {
          sourceDigest: plan.source.modelDigest,
          modelId: plan.source.modelId,
          planDigest,
          sourceKind: plan.source.kind,
        },
        requiredCapabilities: [product, 'bruno.occurrence-binding'],
        authorization: { allowed: true, scope: 'publication' },
      },
    ).output;
  const { binding, files } = (
    tool ? readProjectionResult(projected, plan) : projected
  ).data;
  if (tool) validateBrunoToolBinding(binding, plan, delivery, context);
  const byteDigests = Object.fromEntries(
    Object.entries(files).map(([file, bytes]) => [
      file,
      `sha256:${digestBytes(bytes)}`,
    ]),
  );
  return {
    files,
    byteDigests,
    inventory: {
      [product]: { base: 'acceptance-root' as const, files: byteDigests },
    },
    sliceDigests: (key: string) => ({
      [product]: brunoSliceDigest(binding, key, byteDigests),
    }),
  };
}
