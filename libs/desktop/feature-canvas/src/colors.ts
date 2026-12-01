import {
  CONTEXT_KIND_LABELS,
  EVIDENCE_KIND_LABELS,
  evidenceTimeRolesOf,
  PARTICIPANT_KIND_LABELS,
  ROLE_KIND_LABELS,
} from '@evidence-poc/evidence-schema';

import type { EntityAST } from '@evidence-poc/evidence-schema';
import type { FlowNodeOverlay } from '@evidence-poc/evidence-canvas-interaction';
import {
  CATEGORY_TOKENS,
  FLOW_HIGHLIGHT_STYLES,
} from '@evidence-poc/desktop-ui-kit';
export {
  EDGE_STYLES,
  CATEGORY_TOKENS,
  ROLE_BADGE_STYLE,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_KIND_TO_ROLE,
  flowStrokeDasharray,
} from '@evidence-poc/desktop-ui-kit';
export { TERMINAL_REMEDY_LABELS } from '@evidence-poc/evidence-schema';

export function flowNodeOpacity(
  overlay: FlowNodeOverlay | undefined,
  muted: boolean,
) {
  const role = overlay?.participantRole;
  if (role === 'actor' || role === 'recipient') return 1;
  if (role === 'party') return FLOW_HIGHLIGHT_STYLES.party;
  if (overlay?.progressState)
    return FLOW_HIGHLIGHT_STYLES[overlay.progressState];
  if (role === 'flow_member') return FLOW_HIGHLIGHT_STYLES.actorMember;
  return muted ? FLOW_HIGHLIGHT_STYLES.flowStepDimOpacity : undefined;
}

export const CATEGORY_COLORS = {
  evidence: CATEGORY_TOKENS.evidence.stroke,
  participant: CATEGORY_TOKENS.participant.stroke,
  role: CATEGORY_TOKENS.role.stroke,
} as const;

/**
 * Kind of a node, in the words the model uses.
 *
 * The names come from the schema vocabulary so the canvas and the inspector
 * cannot label the same kind differently.
 */
export const entityKindLabel = (entity: EntityAST): string => {
  switch (entity.category) {
    case 'evidence':
      return EVIDENCE_KIND_LABELS[entity.kind];
    case 'participant':
      return PARTICIPANT_KIND_LABELS[entity.kind];
    case 'role':
      return ROLE_KIND_LABELS[entity.kind];
    case 'context':
      return CONTEXT_KIND_LABELS[entity.kind];
  }
};

/** Type annotations used on the standard fulfillment diagram. */
export const diagramType = (entity: EntityAST): string => {
  if (entity.category === 'evidence') {
    switch (entity.kind) {
      case 'fulfillment_request':
        return 'request';
      case 'fulfillment_confirmation':
        return 'confirmation';
      case 'other_evidence':
        return 'evidence';
    }
  }
  return entity.kind === 'third_party' ? '3rd system' : entity.kind;
};

export const entityColor = (entity: EntityAST): string =>
  CATEGORY_TOKENS[entity.category].stroke;

/** Evidence keeps square corners, roles and participants are rounded cards. */
export const entityRadius = (entity: EntityAST): number =>
  entity.category === 'participant' && entity.domainRole
    ? 16
    : CATEGORY_TOKENS[entity.category].radius;

/**
 * The business time a card shows, in reading order.
 *
 * A window joins its two ends with an arrow (`开始 → 截止`) so the card states a
 * period; a single attribute stays one word because a signing or a confirmation
 * is an instant.
 */
export const formatBusinessTimeWindow = (
  names: readonly string[],
  labelOf: (name: string) => string | undefined,
): string | null => {
  if (names.length === 0) {
    return null;
  }

  return names.map((name) => labelOf(name) ?? name).join(' → ');
};

/** How a node states its relationship to the clock. */
export type NodeShape = 'interval' | 'moment' | 'capability' | 'card';

export const entityShape = (entity: EntityAST): NodeShape => {
  if (entity.category !== 'evidence') {
    return entity.category === 'participant' && entity.domainRole
      ? 'capability'
      : 'card';
  }

  return evidenceTimeRolesOf(entity).includes('occurrence')
    ? 'moment'
    : 'interval';
};
