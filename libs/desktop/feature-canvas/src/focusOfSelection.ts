import type { ModelSelection } from '@evidence/model-session/view';
import type { InquiryFocus } from '@evidence/desktop-contracts/agentIpc';

export function focusOfSelection(
  selection: ModelSelection,
): InquiryFocus | null {
  if (selection.kind === 'none') return null;
  return selection.kind === 'relationship'
    ? { kind: 'relationship', edgeId: selection.edgeId }
    : { kind: 'entities', nodeIds: selection.nodeIds };
}
