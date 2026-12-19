import type { PendingAssumption } from '@evidence/model-core';
import type { CommandContext } from '../context.js';

/** Print the same business decision checklist in local and release checks. */
export function reportPendingAssumptions(
  context: CommandContext,
  pending: readonly (Omit<PendingAssumption, 'storyIds'> & {
    readonly storyIds: readonly string[];
  })[],
  strict = false,
): boolean {
  for (const { id, summary, impact, storyIds } of pending)
    context.stderr(
      `${strict ? 'ERROR' : 'WARN'} ASSUMPTION_UNRESOLVED: ${id} [${impact}] ${summary} (stories: ${storyIds.join(', ')})`,
    );
  return strict && pending.length > 0;
}
