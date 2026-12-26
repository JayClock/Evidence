import type { AcceptancePlan } from '@evidence/acceptance-compiler';
import type { ExtensionRegistry } from '@evidence/acceptance-compiler/extensions';
import type {
  ImplementationContext,
  ImplementationContextInput,
} from '@evidence/acceptance-compiler/implementation';
import { requireDefaultProduct } from '@evidence/acceptance-compiler/products';
import { renderInteractionDelivery } from '../interactionDelivery.js';
import { digestBytes, compactCanonicalJson } from '@evidence/schema';
import { digestOf } from '@evidence/model-core';
import { validateBrunoToolBinding } from './bruno/brunoToolBinding.js';
import { brunoSliceDigest } from './bruno/brunoSlices.js';
import {
  readProjectionResult,
  type ProjectionResult,
} from './bruno/projectionResult.js';

const planProduct = 'implementation.plan';
requireDefaultProduct(
  'export',
  planProduct,
  'implementation-slices',
  undefined,
  '2',
);
function digests(files: Readonly<Record<string, string>>) {
  return Object.fromEntries(
    Object.entries(files).map(([file, bytes]) => [
      file,
      `sha256:${digestBytes(bytes)}`,
    ]),
  );
}

export function projectImplementationProducts(
  registry: ExtensionRegistry,
  plan: AcceptancePlan,
  delivery: ImplementationContextInput['delivery'],
  context: ImplementationContext,
  mode: 'publish' | 'verify',
  tool?: ProjectionResult,
) {
  const { tasks, interactions } = renderInteractionDelivery(context);
  const implementationFiles: Record<string, string> = {
    'tasks.md': tasks,
    'interactions.md': interactions,
  };
  if (mode === 'publish')
    implementationFiles['plan.json'] =
      compactCanonicalJson(context.implementationPlan) + '\n';
  const implementationDigests = digests(implementationFiles);
  // The caller already holds the published plan during preflight. Derive its
  // expected bytes independently without retaining another serialized copy.
  if (mode === 'verify')
    implementationDigests['plan.json'] = digestOf(context.implementationPlan);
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
  const byteDigests = digests(files);
  return {
    files,
    implementationFiles,
    implementationDigests,
    byteDigests,
    inventory: {
      [planProduct]: {
        base: 'implementation-root' as const,
        files: implementationDigests,
      },
      [product]: { base: 'acceptance-root' as const, files: byteDigests },
    },
    sliceDigests: (key: string) => ({
      [product]: brunoSliceDigest(binding, key, byteDigests),
    }),
  };
}
