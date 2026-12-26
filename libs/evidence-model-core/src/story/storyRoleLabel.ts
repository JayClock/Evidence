import type { StoryRole } from './types.js';

export const storyRoleLabel = ({
  roleLabel,
  parties,
  instanceName,
}: StoryRole): string => {
  if (instanceName) return `${instanceName}（${roleLabel}）`;
  return parties.length
    ? `${roleLabel}（${parties.map((party) => party.partyLabel).join('、')}）`
    : roleLabel;
};
