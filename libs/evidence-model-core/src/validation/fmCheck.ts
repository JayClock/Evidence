import {
  isRecord,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import { completenessGaps, selectScope, ScopeSelectionError } from './scope.js';
import { storyIssueLocation } from './storyIssueLocation.js';
import { digestOf } from './modelDigest.js';
import { analyzeTraceability } from './traceability.js';
import {
  auditContractContextConnectivity,
  auditDomainRoleNaming,
  type ModelAdvisory,
} from './lintRules.js';

/** Breaking report contract: static model checks never claim HTTP acceptance. */
export const FM_CHECK_VERSION = 6;
export interface FmCheckReport {
  checkVersion: number;
  valid: boolean;
  consistent: boolean;
  complete: boolean | null;
  scopeRefs: readonly string[];
  contextRefs: readonly string[];
  gaps: readonly string[];
  humanConfirmation: 'not-asserted-by-machine';
  modelDigest: string;
  inputChanged: boolean;
  modelValidated: boolean;
  /** Declared examples, not executed tests. Export/run standard scripts separately. */
  testExampleCount: number;
  errors: readonly string[];
  advisories: readonly ModelAdvisory[];
}
export interface FmCheckRequest {
  model: DomainModelDocument;
  sourceIssues?: readonly string[];
  scopeRefs?: readonly string[];
  modelDigest?: string;
  currentDigest?: () => string;
}
export interface FmCheckOutcome {
  report: FmCheckReport;
  selected: DomainModelDocument | null;
}
const dedupe = (messages: readonly string[]): string[] => [
  ...new Set(messages),
];

const contractFields = [
  'checkVersion',
  'consistent',
  'complete',
  'valid',
  'inputChanged',
  'modelValidated',
  'errors',
  'gaps',
  'scopeRefs',
  'modelDigest',
] as const;

const isStringList = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** Evaluate saved evidence without treating a digest mismatch as a malformed report. */
export function evaluateFmCheckContract(
  report: unknown,
  options: {
    requiredScopes?: readonly string[];
    expectedDigest?: string;
    requireComplete?: boolean;
    requireModelValidated?: boolean;
  } = {},
): {
  valid: boolean;
  stale: boolean;
  errors: readonly string[];
  evidence: Record<string, unknown>;
} {
  if (!isRecord(report)) {
    return {
      valid: false,
      stale: false,
      errors: ['FM check report is not a JSON object'],
      evidence: {},
    };
  }
  const evidence = Object.fromEntries(
    contractFields.map((field) => [field, report[field]]),
  );
  const {
    checkVersion,
    consistent,
    complete,
    valid,
    inputChanged,
    modelValidated,
    errors: reported,
    gaps,
    scopeRefs,
    modelDigest,
  } = evidence;
  const errors: string[] = [];
  if (checkVersion !== FM_CHECK_VERSION) {
    errors.push(
      `FM check contract is not version ${FM_CHECK_VERSION}: ${JSON.stringify(checkVersion)}`,
    );
  }
  if (consistent !== true)
    errors.push('FM check did not report consistent: true');
  if (complete !== true && (options.requireComplete || complete !== null)) {
    errors.push(
      'FM check did not report complete: true for the requested scope',
    );
  }
  if (valid !== true) errors.push('FM check did not report valid: true');
  if (inputChanged !== false)
    errors.push('FM inputs changed after the check; the evidence is stale');
  if (
    typeof modelValidated !== 'boolean' ||
    (options.requireModelValidated !== false && !modelValidated)
  ) {
    errors.push('FM check did not report modelValidated: true');
  }
  if (!isStringList(reported))
    errors.push('FM check errors must be an array of strings');
  else if (reported.length)
    errors.push(`FM check reported ${reported.length} error(s)`);
  if (!isStringList(gaps))
    errors.push('FM check gaps must be an array of strings');
  else if (gaps.length && (options.requireComplete || complete === true)) {
    errors.push(`FM check reported ${gaps.length} gap(s)`);
  }
  if (!isStringList(scopeRefs))
    errors.push('FM check scopeRefs must be an array of strings');
  const covered = new Set(isStringList(scopeRefs) ? scopeRefs : []);
  evidence['scopeRefs'] = [...covered].sort();
  for (const scope of options.requiredScopes ?? []) {
    if (!covered.has(scope))
      errors.push(`FM check does not cover scope '${scope}'`);
  }
  const hasDigest = typeof modelDigest === 'string' && modelDigest.length > 0;
  if (!hasDigest) errors.push('FM check must provide a model digest');
  const stale =
    inputChanged === true ||
    (hasDigest &&
      options.expectedDigest !== undefined &&
      options.expectedDigest !== modelDigest);
  return { valid: !stale && errors.length === 0, stale, errors, evidence };
}

/** Consistency and responsibility completeness only; not a backend test runner. */
export const buildFmCheckReport = (request: FmCheckRequest): FmCheckOutcome => {
  const { model, scopeRefs } = request;
  const digest = request.modelDigest ?? digestOf(model);
  const traceability = analyzeTraceability(model);
  const staticErrors = dedupe([
    ...(request.sourceIssues ?? []),
    ...strictValidateDomainModel(model).issues.map((issue) => {
      const location = storyIssueLocation(model, issue.path);
      const message = `${issue.path}: ${issue.message}`;
      if (!location) return message;
      const factId = location.stepId ?? location.fixtureId;
      return `${location.story.id}${factId ? `#${factId}` : ''} (${message})`;
    }),
    ...traceability.errors,
  ]);
  const modelValidated = staticErrors.length === 0;
  let selected: DomainModelDocument | null = null;
  if (scopeRefs !== undefined && modelValidated) {
    try {
      selected = selectScope(model, scopeRefs);
    } catch (error) {
      if (!(error instanceof ScopeSelectionError)) throw error;
      staticErrors.push(error.message);
    }
  }
  const target = selected ?? model;
  const gaps = modelValidated ? completenessGaps(target, staticErrors) : [];
  const inputChanged = (request.currentDigest?.() ?? digest) !== digest;
  const errors = dedupe([
    ...staticErrors,
    ...(inputChanged ? ['Model inputs changed during validation'] : []),
  ]);
  const consistent = staticErrors.length === 0 && !inputChanged;
  const complete =
    scopeRefs === undefined ? null : gaps.length === 0 && consistent;
  return {
    report: {
      checkVersion: FM_CHECK_VERSION,
      valid: errors.length === 0 && complete !== false,
      consistent,
      complete,
      scopeRefs: scopeRefs === undefined ? [] : [...scopeRefs],
      contextRefs:
        selected?.entities
          .filter((entity) => entity.category === 'context')
          .map((entity) => entity.id)
          .sort() ?? [],
      gaps: dedupe(gaps),
      humanConfirmation: 'not-asserted-by-machine',
      modelDigest: digest,
      inputChanged,
      modelValidated,
      testExampleCount: target.stories.reduce(
        (count, story) => count + story.steps.length,
        0,
      ),
      errors,
      advisories: [
        ...auditDomainRoleNaming(model),
        ...auditContractContextConnectivity(model),
        ...traceability.advisories,
      ],
    },
    selected,
  };
};
