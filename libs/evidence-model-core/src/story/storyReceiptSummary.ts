import { storyRoleLabel } from './storyRoleLabel.js';
import type {
  DocumentCardField,
  StoryDocumentCard,
  StoryScene,
} from './types.js';

export function summarizeStoryReceiptFields({
  submittedFields,
  systemFields,
}: Pick<StoryDocumentCard, 'submittedFields' | 'systemFields'>) {
  const highlights: DocumentCardField[] = [];
  let primaryRank = 0;
  for (const fields of [systemFields, submittedFields]) {
    for (const field of fields) {
      if (field.emphasis !== 'highlight' || field.internalIdentifier) continue;
      const unitRank = field.isMoney ? 4 : 1;
      const originRank = field.derivation?.consumedByDerivation
        ? 0
        : field.origin === 'derived'
          ? 3
          : field.origin === 'submitted'
            ? 2
            : 1;
      const payoutRank =
        field.isMoney && /(?:应付|实付|净额|净应付)/u.test(field.label) ? 2 : 0;
      const rank = unitRank + originRank + payoutRank;
      if (rank > primaryRank) {
        highlights.unshift(field);
        primaryRank = rank;
      } else {
        highlights.push(field);
      }
    }
  }
  return { primary: highlights[0], highlights };
}

export function summarizeStoryReceipt({ activity, documentCard }: StoryScene) {
  const { actor, recipient } = activity;
  const roles = [
    {
      label: '经办方',
      value:
        actor.roleLabel === actor.roleId
          ? '经办方待明确'
          : storyRoleLabel(actor),
    },
  ];
  if (
    recipient &&
    recipient.roleId !== actor.roleId &&
    recipient.roleLabel !== recipient.roleId
  )
    roles.push({ label: '接收方', value: storyRoleLabel(recipient) });
  return { ...summarizeStoryReceiptFields(documentCard), roles };
}
