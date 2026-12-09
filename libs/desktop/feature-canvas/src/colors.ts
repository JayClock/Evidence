import type { FlowNodeOverlay } from '@evidence/canvas-interaction';
import { FLOW_HIGHLIGHT_STYLES } from '@evidence/desktop-ui-kit';
export {
  EDGE_STYLES,
  CATEGORY_TOKENS,
  ROLE_BADGE_STYLE,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_KIND_TO_ROLE,
  flowStrokeDasharray,
} from '@evidence/desktop-ui-kit';
export { entityKindLabel, TERMINAL_REMEDY_LABELS } from '@evidence/schema';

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
