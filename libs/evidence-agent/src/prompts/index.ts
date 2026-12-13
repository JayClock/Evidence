import { MODELING_PROMPT } from './modeling.js';
import { ROLE_PROMPT } from './role.js';
import {
  CLARIFICATION_PROMPT,
  STORY_SAMPLE_INSTRUCTIONS,
  STORMING_PROMPT,
  WHAT_IF_PROMPT,
  WORKFLOW_PROMPT,
} from './workflow.js';

/** Shipped in the order in which the agent reads them. */
export const EVIDENCE_PROMPT_SECTIONS = {
  role: ROLE_PROMPT,
  modeling: MODELING_PROMPT,
  rehearsal: STORY_SAMPLE_INSTRUCTIONS,
  storming: STORMING_PROMPT,
  clarification: CLARIFICATION_PROMPT,
  whatIf: WHAT_IF_PROMPT,
  workflow: WORKFLOW_PROMPT,
} as const;

export type PromptSectionKey = keyof typeof EVIDENCE_PROMPT_SECTIONS;
export const EVIDENCE_PROMPT_ORDER: readonly PromptSectionKey[] = Object.keys(
  EVIDENCE_PROMPT_SECTIONS,
) as PromptSectionKey[];

export function composeEvidenceSystemPrompt({
  omit = [],
}: { omit?: readonly PromptSectionKey[] } = {}): string {
  return EVIDENCE_PROMPT_ORDER.filter((key) => !omit.includes(key))
    .map((key) => EVIDENCE_PROMPT_SECTIONS[key])
    .join('\n\n');
}

export {
  CLARIFICATION_PROMPT,
  MODELING_PROMPT,
  STORY_SAMPLE_INSTRUCTIONS,
  ROLE_PROMPT,
  STORMING_PROMPT,
  WHAT_IF_PROMPT,
  WORKFLOW_PROMPT,
};

/** One prompt string, for a host that replaces the system prompt wholesale. */
export const EVIDENCE_SYSTEM_PROMPT = composeEvidenceSystemPrompt();

export { L1_STORY_DRAFTING_PROMPT } from './l1-story-drafting.js';
export { L2_SUBGRAPH_HARDENING_PROMPT } from './l2-subgraph-hardening.js';
