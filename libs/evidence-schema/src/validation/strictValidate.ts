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
  const syntax = parsed.success
    ? parsed
    : DomainModelDocumentSyntaxSchema.safeParse(input);
  const warnings = syntax.success
    ? mapZodIssues(collectStoryWarnings(syntax.data), input)
    : [];
  return {
    valid: parsed.success,
    issues: parsed.success
      ? []
      : dedupeIssues(mapZodIssues(parsed.error.issues, input)),
    ...(warnings.length && { warnings }),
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
  for (const [index, journey] of document.journeys.entries())
    if (journey.prerequisiteOverrides)
      warnings.push({
        code: 'custom',
        path: ['journeys', index, 'prerequisiteOverrides'],
        message:
          'prerequisiteOverrides is deprecated. Use prerequisiteBindings.',
        params: { validationCode: 'journey.binding', objectId: journey.id },
      });
  return warnings;
}

/** Validates without normalizing/mutating the caller's source objects. */
export function assertValidDomainModel(
  input: unknown,
): asserts input is DomainModelDocument {
  const result = strictValidateDomainModel(input);
  if (!result.valid) throw new DomainModelValidationError(result.issues);
}
