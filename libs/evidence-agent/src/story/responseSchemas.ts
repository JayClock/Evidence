import { z } from 'zod';

/** Parse a model's JSON response, including a surrounding code fence. */
export const responseObject = (value: string): unknown =>
  JSON.parse(
    value.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/u, '$1'),
  );

const text = z.string().trim().min(1);

export const NarrationSchema = z
  .object({ headline: text.max(180), prose: text.max(600) })
  .strict();

export const StoryDraftSchema = z
  .object({ narrative: NarrationSchema })
  .strict();
