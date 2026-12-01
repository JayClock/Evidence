import type { StoryKind } from '@evidence-poc/evidence-schema';

const segmentColors = {
  primary: '#2563eb',
  shared: '#64748b',
  breach: '#c2410c',
  negative: '#dc2626',
} as const;

export const FLOW_HIGHLIGHT_STYLES = {
  ...segmentColors,
  haloWidth: 5.5,
  breachDash: '8 4',
  negativeDash: '4 4',
  dimOpacity: 0.15,
  flowStepDimOpacity: 0.55,
  completed: 0.65,
  active: 1,
  upcoming: 0.3,
  blocked: 0.25,
  actorMember: 0.48,
  party: 0.85,
  actorRing: '#925b08',
  recipientRing: '#6553a0',
  frozenStroke: '#64748b',
  frozenDash: '3 5',
} as const;

export const FLOW_KIND_TO_ROLE = {
  primary: 'primary',
  breach_branch: 'breach',
  negative: 'negative',
} as const satisfies Record<StoryKind, keyof typeof segmentColors>;

export function flowStrokeDasharray(
  role: keyof typeof segmentColors,
): string | undefined {
  if (role === 'breach') return FLOW_HIGHLIGHT_STYLES.breachDash;
  if (role === 'negative') return FLOW_HIGHLIGHT_STYLES.negativeDash;
  return undefined;
}

export const FLOW_KIND_SHORT_LABELS = {
  primary: '主流程',
  breach_branch: '违约处置',
  negative: '负向拒绝',
} as const satisfies Record<StoryKind, string>;

export const FLOW_SEGMENT_LABELS = {
  primary: FLOW_KIND_SHORT_LABELS.primary,
  shared: '前置步骤',
  breach: FLOW_KIND_SHORT_LABELS.breach_branch,
  negative: FLOW_KIND_SHORT_LABELS.negative,
} as const satisfies Record<keyof typeof segmentColors, string>;
