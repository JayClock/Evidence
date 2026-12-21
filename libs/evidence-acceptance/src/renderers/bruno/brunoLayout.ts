import type { AcceptanceTier, SuiteFlow } from '@evidence/acceptance-compiler';
import { ordinal } from './literals.js';

export const brunoStages = {
  smoke: { folder: '00-smoke', name: 'Smoke', tag: 'tier-smoke' },
  happy: { folder: '10-happy-path', name: 'Happy path', tag: 'tier-happy' },
  rule_counterexample: {
    folder: '20-rule-counterexamples',
    name: 'Rule counterexamples',
    tag: 'tier-rule-counterexample',
  },
  derived_negative: {
    folder: '30-derived-neg',
    name: 'Derived negative',
    tag: 'tier-neg-derived',
  },
} satisfies Record<
  AcceptanceTier,
  { folder: string; name: string; tag: string }
>;

export function brunoRequestPath(
  folder: string,
  stepIndex: number,
  ref: string,
): string {
  const slug = ref
    .slice(ref.lastIndexOf('#') + 1)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .slice(0, 64);
  return `${folder}/${ordinal(stepIndex)}-${slug || 'request'}.bru`;
}

/** Folder numbering is local to each tier and follows the projection order. */
export interface BrunoFlowLayout {
  flow: SuiteFlow;
  folder: string;
  seq: number;
  requestPaths: string[];
}

export function brunoFlowFolder(
  tier: AcceptanceTier,
  id: string,
  index: number,
): string {
  const name =
    tier === 'derived_negative'
      ? encodeURIComponent(id)
      : `flow-${ordinal(index)}`;
  return `${brunoStages[tier].folder}/${name}`;
}

export function layoutBrunoFlows(
  flows: readonly SuiteFlow[],
): BrunoFlowLayout[] {
  const counts = new Map<AcceptanceTier, number>();
  return flows.map((flow) => {
    const { tier, id, steps } = flow;
    const index = counts.get(tier) ?? 0;
    counts.set(tier, index + 1);
    const folder = brunoFlowFolder(tier, id, index);
    return {
      flow,
      folder,
      seq: index + 1,
      requestPaths: steps.map(({ ref }, i) => brunoRequestPath(folder, i, ref)),
    };
  });
}
