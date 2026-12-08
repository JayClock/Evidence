import type { ModelSelection } from '@evidence-poc/evidence-model-session';
import type { InquiryFocus } from '@evidence-poc/desktop-contracts/agentIpc';

export function focusOfSelection(
  selection: ModelSelection,
): InquiryFocus | null {
  if (selection.kind === 'none') return null;
  return selection.kind === 'relationship'
    ? { kind: 'relationship', edgeId: selection.edgeId }
    : { kind: 'entities', nodeIds: selection.nodeIds };
}
