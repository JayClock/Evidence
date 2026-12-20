import {
  contractDigestSchema,
  contractSourceSchema,
  generateContractSchema,
  readVersionedContract,
} from '@evidence/schema';
import { z } from 'zod';
import { digestOf } from './modelDigest.js';

const strings = z.array(z.string()).readonly();
export const modelAdvisorySchema = z.strictObject({
  code: z.enum([
    'ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC',
    'ATTRIBUTE_SOURCE_UNVERIFIED',
    'UNPAIRED_FULFILLMENT_REQUEST',
    'CONTRACT_CONTEXT_ISOLATED',
  ]),
  entityId: z.string().min(1),
  message: z.string(),
  suggestion: z.string().optional(),
});

const fmCheckData = z.strictObject({
  valid: z.boolean(),
  consistent: z.boolean(),
  complete: z.boolean().nullable(),
  scopeRefs: strings,
  contextRefs: strings,
  gaps: strings,
  humanConfirmation: z.literal('not-asserted-by-machine'),
  modelDigest: contractDigestSchema,
  inputChanged: z.boolean(),
  modelValidated: z.boolean(),
  testExampleCount: z.int().nonnegative(),
  errors: strings,
  advisories: z.array(modelAdvisorySchema).readonly(),
});
export type FmCheckReport = z.infer<typeof fmCheckData>;

export const modelCheckSchema = z.strictObject({
  kind: z.literal('ModelCheck'),
  schemaVersion: z.literal(1),
  source: contractSourceSchema,
  data: fmCheckData,
});
export type ModelCheck = z.infer<typeof modelCheckSchema>;

const evidence = fmCheckData.pick({
  consistent: true,
  complete: true,
  valid: true,
  inputChanged: true,
  modelValidated: true,
  errors: true,
  gaps: true,
  scopeRefs: true,
  modelDigest: true,
});

export const modelCheckEvaluationSchema = z.strictObject({
  kind: z.literal('ModelCheckEvaluation'),
  schemaVersion: z.literal(1),
  source: contractSourceSchema,
  data: z.strictObject({
    valid: z.boolean(),
    stale: z.boolean(),
    errors: strings,
    evidence,
  }),
});
export type ModelCheckEvaluation = z.infer<typeof modelCheckEvaluationSchema>;

export function modelCheckPolicyDigest({
  complete,
  scopeRefs,
}: Pick<FmCheckReport, 'complete' | 'scopeRefs'>): string {
  return digestOf({
    scope: complete === null ? null : [...new Set(scopeRefs)].sort(),
  });
}

export function readModelCheck(input: unknown): ModelCheck {
  const check = readVersionedContract(
    modelCheckSchema,
    input,
    'MODEL_CHECK_SHAPE',
  );
  const { data, source } = check;
  if (data.modelDigest !== source.modelDigest)
    throw new Error('MODEL_CHECK_SOURCE: check digest differs from its source');
  if (
    (data.complete === null && data.scopeRefs.length > 0) ||
    source.policyDigest !== modelCheckPolicyDigest(data)
  )
    throw new Error(
      'MODEL_CHECK_POLICY: scope does not match its policy digest',
    );
  if (
    data.consistent !== (data.errors.length === 0) ||
    data.valid !== (data.consistent && data.complete !== false) ||
    (data.complete === true && (!data.consistent || data.gaps.length > 0)) ||
    (data.consistent && (!data.modelValidated || data.inputChanged))
  )
    throw new Error('MODEL_CHECK_CONCLUSION: inconsistent check flags');
  return check;
}

export function readModelCheckEvaluation(input: unknown): ModelCheckEvaluation {
  const evaluation = readVersionedContract(
    modelCheckEvaluationSchema,
    input,
    'MODEL_CHECK_EVALUATION_SHAPE',
  );
  const { data, source } = evaluation;
  if (data.evidence.modelDigest !== source.modelDigest)
    throw new Error(
      'MODEL_CHECK_EVALUATION_SOURCE: evidence differs from its source',
    );
  if (
    data.valid !== (!data.stale && data.errors.length === 0) ||
    (data.valid && (!data.evidence.valid || data.evidence.inputChanged))
  )
    throw new Error(
      'MODEL_CHECK_EVALUATION_CONCLUSION: inconsistent evaluation flags',
    );
  return evaluation;
}

export const generateModelCheckSchema = () =>
  generateContractSchema('model-check', modelCheckSchema);
export const generateModelCheckEvaluationSchema = () =>
  generateContractSchema('model-check-evaluation', modelCheckEvaluationSchema);
