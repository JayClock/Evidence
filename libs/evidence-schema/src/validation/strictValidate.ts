import {
  DomainModelDocumentSyntaxSchema,
  type DomainModelDocument,
} from '../model/document.js';
import {
  dedupeIssues,
  DomainModelValidationError,
  type ValidationResult,
} from './errors.js';
import { mapZodIssues } from './mapZodIssues.js';
import { refineDomainModel } from './validateDocument.js';
import { validateStories } from './validateStory.js';

export const DomainModelDocumentSchema =
  DomainModelDocumentSyntaxSchema.superRefine(refineDomainModel);

/** Syntax comes from the AST schemas; graph semantics from their superRefine. */
export function strictValidateDomainModel(input: unknown): ValidationResult {
  const parsed = DomainModelDocumentSchema.safeParse(input);
  if (parsed.success) {
    const warnings = mapZodIssues(collectStoryWarnings(parsed.data), input);
    return { valid: true, issues: [], ...(warnings.length && { warnings }) };
  }
  return {
    valid: false,
    issues: dedupeIssues(mapZodIssues(parsed.error.issues, input)),
  };
}

function collectStoryWarnings(document: DomainModelDocument) {
  const warnings: Parameters<typeof mapZodIssues>[0][number][] = [];
  validateStories(
    document,
    { addIssue: () => undefined },
    (index, validationCode, path, message, objectId) => {
      warnings.push({
        code: 'custom',
        path: ['stories', index, ...path],
        message,
        params: { validationCode, objectId },
      });
    },
  );
  return warnings;
}

/** Validates without normalizing/mutating the caller's source objects. */
export function assertValidDomainModel(
  input: unknown,
): asserts input is DomainModelDocument {
  const result = strictValidateDomainModel(input);
  if (!result.valid) throw new DomainModelValidationError(result.issues);
}
