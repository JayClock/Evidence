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

export const DomainModelDocumentSchema =
  DomainModelDocumentSyntaxSchema.superRefine(refineDomainModel);

/** Share one traversal for graph errors and story warnings on a typed AST. */
export function strictValidateDomainModel(input: unknown): ValidationResult {
  const syntax = DomainModelDocumentSyntaxSchema.safeParse(input);
  if (!syntax.success) {
    // Keep graph errors that Zod can still report for continuable syntax issues.
    const parsed = DomainModelDocumentSchema.safeParse(input);
    return {
      valid: false,
      issues: dedupeIssues(
        mapZodIssues((parsed.error ?? syntax.error).issues, input),
      ),
    };
  }
  const errors: Parameters<typeof mapZodIssues>[0][number][] = [];
  const notices: typeof errors = [];
  refineDomainModel(
    syntax.data,
    { addIssue: (issue) => errors.push(issue) },
    { addIssue: (issue) => notices.push(issue) },
  );
  const warnings = mapZodIssues(notices, input);
  return {
    valid: errors.length === 0,
    issues: dedupeIssues(mapZodIssues(errors, input)),
    ...(warnings.length && { warnings }),
  };
}

/** Validates without normalizing/mutating the caller's source objects. */
export function assertValidDomainModel(
  input: unknown,
): asserts input is DomainModelDocument {
  const result = strictValidateDomainModel(input);
  if (!result.valid) throw new DomainModelValidationError(result.issues);
}
