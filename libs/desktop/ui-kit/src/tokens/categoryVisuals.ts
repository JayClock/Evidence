import { graph, visuals } from './theme.generated.ts';

export const CATEGORY_TOKENS = {
  context: {
    stroke: visuals.domain_context_border,
    businessFill: visuals.domain_context_business,
    tint: visuals.domain_context_subtle,
    text: visuals.domain_context,
    borderMuted: visuals.domain_context_border_muted,
    radius: graph.context_radius,
    label: '业务边界',
  },
  evidence: {
    stroke: visuals.domain_evidence_border,
    businessFill: visuals.domain_evidence_business,
    tint: visuals.domain_evidence_subtle,
    text: visuals.domain_evidence,
    borderMuted: visuals.domain_evidence_border_muted,
    radius: graph.evidence_radius,
    label: '凭证',
  },
  participant: {
    stroke: visuals.domain_participant_border,
    businessFill: visuals.domain_participant_business,
    tint: visuals.domain_participant_subtle,
    text: visuals.domain_participant,
    borderMuted: visuals.domain_participant_border_muted,
    radius: graph.participant_radius,
    label: '参与元素',
  },
  role: {
    stroke: visuals.domain_role_border,
    businessFill: visuals.domain_role_business,
    tint: visuals.domain_role_subtle,
    text: visuals.domain_role,
    borderMuted: visuals.domain_role_border_muted,
    radius: graph.role_radius,
    label: '角色',
  },
} as const;

export const ROLE_BADGE_STYLE = {
  fill: graph.badge_fill,
  border: graph.badge_border,
  text: graph.badge_text,
} as const;

export const EDGE_STYLES = {
  stroke: visuals.edge_stroke,
  engineeringStroke: visuals.edge_engineering_stroke,
  role_refs: graph.role_refs,
  outgoing: graph.outgoing,
  incoming: graph.incoming,
  plays_role: graph.plays_role,
  signs: graph.signs,
  dashed: '5 4',
  width: 1.65,
  activeWidth: 2.6,
} as const;
