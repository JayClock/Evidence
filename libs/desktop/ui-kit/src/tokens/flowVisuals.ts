import { graph, visuals } from './theme.generated.ts';

import type { ContextKind, DomainStoryAST, StoryKind } from '@evidence/schema';
import type { BadgeProps } from '../components/badge/Badge.js';

type FlowBadge = { label: string; variant: NonNullable<BadgeProps['variant']> };

export const FLOW_SECTION_LABELS = {
  journeys: '端到端旅程',
  stories: '业务故事',
  structural: '自动推导流程',
} as const;

export const STORY_ROLE_BADGES = {
  journey: { label: '旅程', variant: 'info' },
  pre_contract: { label: '签约前', variant: 'outline' },
  primary: { label: '主线', variant: 'outline' },
  fragment: { label: '片段', variant: 'outline' },
  breach: { label: '违约', variant: 'warning' },
  terminal: { label: '终局', variant: 'destructive' },
} as const satisfies Record<string, FlowBadge>;

export function storyRoleOf(
  story: DomainStoryAST,
  contextKind?: ContextKind,
  terminalWorkObjectRefs?: ReadonlySet<string>,
): keyof typeof STORY_ROLE_BADGES {
  if (story.kind === 'breach_branch') {
    return story.steps.some(({ workObjectRef }) =>
      terminalWorkObjectRefs?.has(workObjectRef),
    )
      ? 'terminal'
      : 'breach';
  }
  if (story.inputs?.length) return 'fragment';
  return contextKind === 'pre_contract' ? 'pre_contract' : 'primary';
}

export const ACCEPTANCE_STATUS_LABELS = {
  compiled: { label: '已就绪', variant: 'success' },
  frontier: { label: '待补充', variant: 'warning' },
  fragment: { label: '可复用片段', variant: 'outline' },
  waiting_upstream: { label: '等待前序', variant: 'outline' },
} as const satisfies Record<string, FlowBadge>;

const segmentColors = {
  primary: visuals.flow_primary,
  shared: visuals.flow_shared,
  breach: visuals.flow_breach,
} as const;

export const FLOW_HIGHLIGHT_STYLES = {
  ...segmentColors,
  haloWidth: 5.5,
  breachDash: '8 4',
  dimOpacity: 0.15,
  flowStepDimOpacity: 0.55,
  completed: 0.65,
  active: 1,
  upcoming: 0.3,
  blocked: 0.25,
  actorMember: 0.48,
  party: 0.85,
  actorRing: graph.actor_ring,
  recipientRing: graph.recipient_ring,
  frozenStroke: graph.frozen_stroke,
  frozenDash: '3 5',
} as const;

export const FLOW_KIND_TO_ROLE = {
  primary: 'primary',
  breach_branch: 'breach',
} as const satisfies Record<StoryKind, keyof typeof segmentColors>;

export function flowStrokeDasharray(
  role: keyof typeof segmentColors,
): string | undefined {
  if (role === 'breach') return FLOW_HIGHLIGHT_STYLES.breachDash;
  return undefined;
}

export const FLOW_SEGMENT_LABELS = {
  primary: '主流程',
  shared: '前置步骤',
  breach: '违约处置',
} as const satisfies Record<keyof typeof segmentColors, string>;
