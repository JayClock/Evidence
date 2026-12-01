import { TerminalRemedyKindSchema } from '@evidence-poc/evidence-schema';
import { z } from 'zod';

/** Accept an injected object or a model's JSON text, never executable content. */
export const responseObject = (value: unknown): unknown => {
  if (typeof value !== 'string') return value;
  return JSON.parse(
    value.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/u, '$1'),
  );
};

const text = z.string().trim().min(1);

export const NarrationSchema = z
  .object({ headline: text.max(180), prose: text.max(600) })
  .strict();

export const StoryDraftSchema = z
  .object({ narrative: NarrationSchema })
  .strict();

export const ExceptionStoryExtractionSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('compensation_pair'),
      storySummary: text.max(240),
      condition: text.max(200),
      request: z
        .object({
          name: text.max(80),
          label: text.max(80),
          fulfillmentAction: text.max(120).optional(),
          responsibleRoleRef: text.optional(),
          deadlineMeaning: text.max(120).optional(),
        })
        .strict(),
      confirmation: z
        .object({
          name: text.max(80),
          label: text.max(80),
          responsibleRoleRef: text.optional(),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('terminal_escalation'),
      storySummary: text.max(240),
      condition: text.max(200),
      remedyKind: TerminalRemedyKindSchema,
      handoffName: text.max(80),
      handoffLabel: text.max(80),
      responsibleRoleRef: text.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('rule_challenge'),
      storySummary: text.max(240),
      targetRuleId: text.optional(),
      rationale: text.max(300),
      suggestedCondition: text.max(300),
      missingEvidenceHint: text.max(120).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('needs_clarification'),
      missingPoints: z.array(text.max(120)).min(1).max(2),
      followUpPrompt: text.max(200),
    })
    .strict(),
]);

export type ExceptionStoryExtractionResult = z.infer<
  typeof ExceptionStoryExtractionSchema
>;
