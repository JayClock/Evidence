import {
  isRecord,
  strictValidateDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import { completenessGaps, selectScope, ScopeSelectionError } from './scope.js';
import { storyBusinessEvidenceErrors } from './storyBusinessEvidence.js';
import { storyIssueLocation } from './storyIssueLocation.js';
import { digestOf } from './modelDigest.js';
import { analyzeTraceability } from './traceability.js';
import {
  auditContractContextConnectivity,
  auditDomainRoleNaming,
  auditUnpairedRequests,
} from './lintRules.js';
import {
  modelCheckPolicyDigest,
  readModelCheck,
  readModelCheckEvaluation,
  type FmCheckReport,
  type ModelCheck,
  type ModelCheckEvaluation,
} from './fmCheckSchema.js';

export type { FmCheckReport } from './fmCheckSchema.js';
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
  validation: ReturnType<typeof strictValidateDomainModel>;
}
const dedupe = (messages: readonly string[]): string[] => [
  ...new Set(messages),
];

const contractFields = [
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

interface EvaluationOptions {
  requiredScopes?: readonly string[];
  expectedDigest?: string;
  requireComplete?: boolean;
  requireModelValidated?: boolean;
}

export function modelCheckOf(
  report: FmCheckReport,
  modelId: string,
): ModelCheck {
  return readModelCheck({
    kind: 'ModelCheck',
    schemaVersion: 1,
    source: {
      kind: 'workspace',
      modelId,
      modelDigest: report.modelDigest,
      policyDigest: modelCheckPolicyDigest(report),
    },
    data: report,
  });
}

export function evaluateModelCheck(
  input: unknown,
  options: EvaluationOptions = {},
): ModelCheckEvaluation {
  const check = readModelCheck(input);
  const data = evaluateReport(check.data, options);
  return readModelCheckEvaluation({
    kind: 'ModelCheckEvaluation',
    schemaVersion: 1,
    source: {
      ...check.source,
      policyDigest: digestOf({
        checkPolicy: check.source.policyDigest,
        ...options,
        requiredScopes: [...new Set(options.requiredScopes)].sort(),
      }),
    },
    data,
  });
}

/** Saved legacy reports predate the version marker. Versioned input always uses the strict reader. */
export function evaluateFmCheckContract(
  report: unknown,
  options: EvaluationOptions = {},
) {
  if (isRecord(report) && ('kind' in report || 'schemaVersion' in report)) {
    try {
      return evaluateModelCheck(report, options).data;
    } catch (error) {
      return {
        valid: false,
        stale: false,
        errors: [String(error)],
        evidence: {},
      };
    }
  }
  return evaluateReport(report, options);
}

/** Evaluate saved evidence without treating a digest mismatch as a malformed report. */
function evaluateReport(
  report: unknown,
  options: EvaluationOptions,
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
  const validation = strictValidateDomainModel(model);
  const staticErrors = dedupe([
    ...(request.sourceIssues ?? []),
    ...validation.issues.map((issue) => {
      const location = storyIssueLocation(model, issue.path);
      const message = `${issue.path}: ${issue.message}`;
      if (!location) return message;
      const factId = location.stepId ?? location.fixtureId;
      return `${location.story.id}${factId ? `#${factId}` : ''} (${message})`;
    }),
    ...(traceability?.errors ?? []),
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
  const gaps = modelValidated ? completenessGaps(target) : [];
  const inputChanged = (request.currentDigest?.() ?? digest) !== digest;
  const errors = dedupe([
    ...staticErrors,
    ...(modelValidated ? storyBusinessEvidenceErrors(target) : []),
    ...(inputChanged ? ['Model inputs changed during validation'] : []),
  ]);
  const consistent = errors.length === 0;
  const complete =
    scopeRefs === undefined ? null : gaps.length === 0 && consistent;
  return {
    report: {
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
        ...auditUnpairedRequests(model),
        ...auditContractContextConnectivity(model),
        ...(traceability?.advisories ?? []),
      ],
    },
    selected,
    validation,
  };
};
