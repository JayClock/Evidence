import type { StoryRole } from './types.js';

export const storyRoleLabel = ({ roleLabel, parties }: StoryRole): string =>
  parties.length
    ? `${roleLabel}（${parties.map((party) => party.partyLabel).join('、')}）`
    : roleLabel;
