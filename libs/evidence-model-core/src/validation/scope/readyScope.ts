import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import { selectScope } from './scopeSelection.js';

/** Everything a successful FM check report has to prove before delivery. */
export interface ReadyScopeReport {
  checkVersion?: unknown;
  consistent?: unknown;
  complete?: unknown;
  valid?: unknown;
  inputChanged?: unknown;
  errors?: unknown;
  gaps?: unknown;
  scopeRefs?: unknown;
  contextRefs?: unknown;
}

/** Raised when a check report does not prove the scope it claims. */
export class ReadyScopeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ReadyScopeError';
  }
}

const isStringArray = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/**
 * Rebuilds the delivered scope from a check report, refusing a weak one.
 *
 * Downstream work consumes the scope identity the check proved, not a bare
 * `valid: true`: consistency is neither delivery readiness nor human approval, so
 * a gap or a stale check keeps the model hand-off closed. HTTP acceptance is
 * separately proved by running the generated standard scripts.
 */
export const readyScope = (
  model: DomainModelDocument,
  report: ReadyScopeReport,
): DomainModelDocument => {
  const ready =
    report.checkVersion === 6 &&
    report.consistent === true &&
    report.complete === true &&
    report.valid === true &&
    Array.isArray(report.errors) &&
    report.errors.length === 0 &&
    Array.isArray(report.gaps) &&
    report.gaps.length === 0 &&
    report.inputChanged === false &&
    isStringArray(report.scopeRefs);

  if (!ready || !isStringArray(report.scopeRefs)) {
    throw new ReadyScopeError(
      'FM needs a successful scope completeness check; consistency is not delivery readiness or human confirmation',
    );
  }

  const selected = selectScope(model, report.scopeRefs);
  const actual = selected.entities
    .filter((entity) => entity.category === 'context')
    .map((entity) => entity.id)
    .sort();

  const checkedContexts = isStringArray(report.contextRefs)
    ? [...report.contextRefs].sort()
    : [];

  if (JSON.stringify(actual) !== JSON.stringify(checkedContexts)) {
    throw new ReadyScopeError(
      'FM checked scope dependencies do not match current source',
    );
  }

  return selected;
};
