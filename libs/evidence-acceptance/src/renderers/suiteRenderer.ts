import type {
  AcceptancePlan,
  AcceptancePlanSource,
  CompiledAcceptancePlan,
} from '@evidence/acceptance-compiler';
import { bindDefaultProduct } from '@evidence/acceptance-compiler/products';
import { compactCanonicalJson } from '@evidence/schema';
import { suiteManifest } from '../suite/schema.js';
import { renderBrunoPlan } from '../extensions.js';
import type { BrunoRenderDelivery } from './bruno/brunoToolBinding.js';

export function renderAcceptanceManifest(plan: AcceptancePlan): string {
  if (!plan.data.flows.length)
    throw new Error(
      'Cannot publish an acceptance plan without executable flows',
    );
  return `${compactCanonicalJson(plan)}\n`;
}

/** Render the acceptance plan and its Bruno artifacts from the same input. */
export function renderAcceptancePlan(
  input: AcceptancePlan,
  {
    delivery,
    expectedSource,
  }: {
    readonly delivery?: BrunoRenderDelivery;
    readonly expectedSource?: AcceptancePlanSource;
  } = {},
): Record<string, string> {
  return renderPlan(input, delivery, expectedSource);
}

export function renderCompiledAcceptancePlan(
  input: CompiledAcceptancePlan,
  delivery?: BrunoRenderDelivery,
): Record<string, string> {
  return renderPlan(input, delivery);
}

const renderPlan = bindDefaultProduct(
  'export',
  'acceptance.plan',
  'acceptance.acceptancePlanProjector',
  (
    input: AcceptancePlan | CompiledAcceptancePlan,
    delivery?: BrunoRenderDelivery,
    expectedSource?: AcceptancePlanSource,
  ): Record<string, string> => {
    const { plan, result } = renderBrunoPlan(input, delivery, expectedSource);
    return {
      ...result.data.files,
      [suiteManifest]: renderAcceptanceManifest(plan),
    };
  },
);
