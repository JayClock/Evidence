import type { TermRef } from './glossaryProjection';

export type { GlossaryOccurrence, TermRef } from './glossaryProjection';

export interface GlossaryQuestion {
  terms: TermRef[];
  nodeIds: string[];
  prompt: string;
  labels: string[];
}
