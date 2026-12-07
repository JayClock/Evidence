import { apiProjectionSchema } from '../schemas/apiProjectionSchema.js';
import { errorDiagnostic, type Diagnostic } from '../diagnostics.js';

/** Validates a produced document against the projection contract. */
export const validateProjection = (
  document: unknown,
): readonly Diagnostic[] => {
  const result = apiProjectionSchema.safeParse(document);
  if (result.success) return [];
  return result.error.issues
    .map(({ path, message }) => {
      const location = `$${path.map((key) => `[${JSON.stringify(typeof key === 'symbol' ? String(key) : key)}]`).join('')}`;
      return errorDiagnostic(
        'PROJECTION_INVALID',
        message,
        undefined,
        location,
      );
    })
    .sort((left, right) => left.location!.localeCompare(right.location!));
};
