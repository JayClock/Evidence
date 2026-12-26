import { z } from 'zod';
import {
  acceptanceTiers,
  negativeDerivationRules,
} from '@evidence/acceptance-compiler';
import { validationReportSchema } from '@evidence/acceptance-compiler/verification';
import { digestOf } from '@evidence/model-core';
import { acceptanceIdentity } from '@evidence/protocol';
import { contractDigestSchema, isRecord } from '@evidence/schema';
import type { AcceptanceReport } from './acceptanceReport.js';

const redacted = '[REDACTED]';
const credentialKey =
  /^(?:authorization|proxyauthorization|cookie|setcookie|xevidencerole|xevidenceactor|password|passwd|clientsecret|secret|credentials?|authprofiles|(?:x)?apikey|(?:access|refresh|id|bearer|x?auth|session|x?csrf)?token)$/i;
const isCredential = (key: string) =>
  credentialKey.test(key.replace(/[-_]/g, ''));

export function redactText(value: string) {
  return value
    .replace(
      /(^|[\s"'`(])((?:\.{0,2}\/|[\w.-]+\/)[^\s"'<>`?#]*)[?#][^\s"'<>`]*/g,
      '$1$2',
    )
    .replace(
      /https?:\/\/[^\s"'<>`]+/gi,
      (url) =>
        url.replace(/^(https?:\/\/)[^/?#]+@/i, '$1').split(/[?#]/, 1)[0]!,
    )
    .replace(/(\b(?:Bearer|Basic)\s+)[\w+/=.-]+/gi, `$1${redacted}`)
    .replace(
      /(\b(?:authorization|proxy-authorization|cookie|set-cookie|x-evidence-(?:role|actor))\s*:\s*)[^\r\n]+/gi,
      `$1${redacted}`,
    )
    .replace(
      /(\b(?:authorization|proxy-authorization|cookie|set-cookie|x[-_]?evidence[-_]?(?:role|actor)|password|passwd|client[-_]?secret|secret|(?:x[-_]?)?api[-_]?key|(?:(?:access|refresh|id|bearer|x[-_]?auth|auth|session|x[-_]?csrf|csrf)[-_]?)?token)["']?\s*[:=]\s*)(\[REDACTED\]|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;&}\]]+)/gi,
      (_match, label: string, secret: string) => {
        const quote =
          secret.startsWith('"') || secret.startsWith("'") ? secret[0] : '';
        return `${label}${quote}${redacted}${quote}`;
      },
    );
}

export function reportJson(value: unknown, space?: number) {
  return JSON.stringify(
    value,
    (key, entry: unknown) => {
      if (isCredential(key)) return redacted;
      if (key === 'href' && typeof entry === 'string')
        return redactText(entry.split(/[?#]/, 1)[0]!);
      return typeof entry === 'string' ? redactText(entry) : entry;
    },
    space,
  );
}

const count = z.int().nonnegative();
const gate = z.enum(['regression', 'dod']).optional();
const totals = z.object({ passed: count, total: count });
const assertion = z
  .object({
    path: z.string(),
    obligationId: z.string().optional(),
    initiatingOccurrenceId: z.string().optional(),
    passed: z.boolean(),
    expected: z.unknown().optional(),
    actual: z.unknown().optional(),
  })
  .transform(({ expected, actual, ...check }) => {
    const sensitive = check.path.split(/[.\s/[\]"':]+/).some(isCredential);
    return {
      ...check,
      expected: sensitive ? redacted : expected,
      actual: sensitive ? redacted : actual,
    };
  });

// Allow only report fields. Runner observations may also carry raw transport data.
const step = z.object({
  id: z.string(),
  flow: z.string(),
  tier: z.enum(acceptanceTiers),
  name: z.string(),
  occurrenceId: z.string().optional(),
  method: z.string(),
  url: z.string(),
  status: z.number().optional(),
  expectedStatus: z.unknown().optional(),
  passed: z.boolean(),
  skipped: z.boolean(),
  skipReason: z.string().optional(),
  errored: z.boolean().optional(),
  durationMs: z.number(),
  failureDetails: z.string().optional(),
  driftIssues: z
    .array(
      z.object({
        type: z.enum([
          'extraneous_field',
          'missing_required',
          'type_mismatch',
          'schema_mismatch',
        ]),
        path: z.string(),
        keyword: z.string(),
        message: z.string(),
      }),
    )
    .optional(),
  assertions: z.array(assertion),
});
const result = {
  targetUrl: z.string(),
  passed: z.boolean(),
  totalDurationMs: z.number(),
  gate,
};
const suite = z.object({
  ...result,
  suitePath: z.string(),
  planDigest: contractDigestSchema.optional(),
  selectedFlowCount: count.optional(),
  tiers: z.record(
    z.enum(acceptanceTiers),
    totals.extend({ failed: count, skipped: count }),
  ),
  origins: z
    .object({
      authored: totals,
      derived: totals,
      rule_counterexample: totals.optional(),
    })
    .optional(),
  emptyReason: z.string().optional(),
  skippedDerivations: z
    .array(
      z.object({
        rule: z.enum(negativeDerivationRules),
        sourceFlowId: z.string(),
        sourceStepRef: z.string(),
        reason: z.string(),
      }),
    )
    .optional(),
  steps: z.array(step),
});
const acceptance = z.object({
  ...result,
  input: acceptanceIdentity.optional(),
  asOf: z.string().optional(),
  pending: z.boolean().optional(),
  suites: z.array(suite),
});
const standalone = acceptance.extend({
  suites: z.array(
    suite.extend({ validation: validationReportSchema.optional() }),
  ),
});

export function readAcceptanceEvidence(
  value: unknown,
  includeValidation: boolean,
): AcceptanceReport {
  const checked = (includeValidation ? standalone : acceptance).safeParse(
    value,
  );
  if (!checked.success)
    throw Error('REPORT_INVALID: invalid HTTP acceptance evidence');
  const report = checked.data;
  const { input } = report;
  if (
    input &&
    report.suites.some(
      ({ planDigest }) =>
        planDigest !== undefined &&
        planDigest !== 'sha256:' + input[input.executedSide]!.suiteDigest,
    )
  )
    throw Error(
      'REPORT_INVALID: suite planDigest does not match the executed input',
    );
  return report;
}

export function acceptanceEvidence(
  report: AcceptanceReport,
  includeValidation: boolean,
): AcceptanceReport {
  return JSON.parse(
    reportJson(readAcceptanceEvidence(report, includeValidation)),
  );
}

// Bind the serialized, redacted evidence and all renderer inputs to one run.
export function withReportDigest<T extends object>(payload: T) {
  return { ...payload, reportDigest: digestOf(payload) };
}

export function readReportPayload(report: unknown) {
  if (!isRecord(report)) throw Error('REPORT_INVALID: expected report JSON');
  const { reportDigest, ...payload } = report;
  if (typeof reportDigest !== 'string' || reportDigest !== digestOf(payload))
    throw Error('REPORT_INVALID: missing or mismatched reportDigest');
  return payload;
}
