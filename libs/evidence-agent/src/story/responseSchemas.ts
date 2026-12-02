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
