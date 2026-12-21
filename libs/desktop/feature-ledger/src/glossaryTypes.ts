import type { SemanticTerm as TermRef } from '@evidence/model-core';

export type {
  GlossaryOccurrence,
  SemanticTerm as TermRef,
} from '@evidence/model-core';

export interface GlossaryQuestion {
  terms: TermRef[];
  nodeIds: string[];
  prompt: string;
  labels: string[];
}
