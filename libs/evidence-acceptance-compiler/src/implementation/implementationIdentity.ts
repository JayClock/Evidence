import { z } from 'zod';
import { name } from '../suiteProtocol.js';
export const implementationSliceKeySchema = z
  .string()
  .regex(/^cap-[a-z0-9-]{1,40}-[0-9a-f]{64}$/);
export const implementationOccurrenceSchema = z.strictObject({
  flowId: name,
  occurrenceId: name,
});
export const implementationSourceLocationSchema = z.strictObject({
  // A portable, model-root-relative JSON file. Names may contain Unicode and spaces.
  file: z.string().regex(
    // eslint-disable-next-line no-control-regex -- Filesystem control characters are unsafe in portable source references.
    /^(?:(?!\.)[^/\\:\x00-\x1f\x7f]+\/)+(?!\.)[^/\\:\x00-\x1f\x7f]+\.json(?![\s\S])/,
  ),
  pointer: z.string().regex(/^#(?:\/(?:[^~#]|~[01])*)?$/),
});

export type ImplementationOccurrence = z.infer<
  typeof implementationOccurrenceSchema
>;

export const implementationOccurrenceKey = ({
  flowId,
  occurrenceId,
}: ImplementationOccurrence) => JSON.stringify([flowId, occurrenceId]);
