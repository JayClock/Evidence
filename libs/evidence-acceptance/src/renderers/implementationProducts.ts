import type {
  AcceptancePlan,
  ExtensionRegistry,
  ImplementationContext,
  ImplementationContextInput,
} from '@evidence/acceptance-compiler';
import { requireDefaultProduct } from '@evidence/acceptance-compiler';
import {
  renderInteractionDelivery,
  validateInteractionDelivery,
} from '../interactionDelivery.js';
import {
  digestBytes,
  compactCanonicalJson,
  prettyCanonicalJson,
} from '@evidence/schema';
import { validateBrunoToolBinding } from './bruno/brunoToolBinding.js';
import { brunoSliceDigest } from './bruno/brunoSlices.js';
import {
  readProjectionResult,
  type ProjectionResult,
} from './bruno/projectionResult.js';

const planProduct = 'implementation.plan';
const clientProduct = 'interaction.acceptance';
for (const product of [planProduct, clientProduct])
  requireDefaultProduct(
    'export',
    product,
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
  tool?: ProjectionResult,
) {
  const { tasks, interactions, template } = renderInteractionDelivery(context);
  validateInteractionDelivery(context, template);
  const implementationFiles = {
    'plan.json': compactCanonicalJson(context.implementationPlan) + '\n',
    'tasks.md': tasks,
    'interactions.md': interactions,
  };
  const clientFiles = {
    'interaction-acceptance.json':
      compactCanonicalJson(context.interactionAcceptancePlan) + '\n',
    'client-binding.example.json': prettyCanonicalJson(template),
  };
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
  const clientDigests = digests(clientFiles);
  return {
    files: { ...files, ...clientFiles },
    implementationFiles,
    byteDigests: { ...byteDigests, ...clientDigests },
    inventory: {
      [planProduct]: {
        base: 'implementation-root' as const,
        files: digests(implementationFiles),
      },
      [clientProduct]: {
        base: 'acceptance-root' as const,
        files: clientDigests,
      },
      [product]: { base: 'acceptance-root' as const, files: byteDigests },
    },
    sliceDigests: (key: string) => ({
      [product]: brunoSliceDigest(binding, key, byteDigests),
    }),
  };
}
