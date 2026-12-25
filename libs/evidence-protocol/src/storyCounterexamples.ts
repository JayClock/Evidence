import { z } from 'zod';

const ref = z.string().min(1).max(512);
const values = z.record(z.string(), z.json());
const hypothesis = z.strictObject({
  asOf: z.string().optional(),
  confirmedAt: z.string().optional(),
  values: values.optional(),
  downstreamValues: z.record(ref, values).optional(),
  omitProofs: z.boolean().optional(),
  replay: z.strictObject({ through: ref, stepRef: ref, values }).optional(),
});
const businessResult = z.enum(['breached', 'not_breached']);
const rejection = { entityRef: ref, ruleId: ref };
export const businessExpectationSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('result'), value: businessResult }),
  z.strictObject({ kind: z.literal('rule'), ruleId: ref, value: z.boolean() }),
  z.strictObject({ kind: z.literal('rejection'), ...rejection }),
]);
export const businessCounterexampleName = z.string().trim().min(1).max(160);
export const businessCounterexampleSchema = z.strictObject({
  id: z.uuid(),
  name: businessCounterexampleName,
  source: z.strictObject({
    kind: z.literal('what_if'),
    flowId: ref,
    flowTitle: z.string(),
    stepRef: ref,
    entityRef: ref,
    entityLabel: z.string(),
    triggerId: ref,
    category: z.enum([
      'missing_confirmation',
      'late_confirmation',
      'deficit',
      'quality_failed',
      'missing_proof',
    ]),
    label: z.string(),
    summary: z.string(),
    targetedRuleId: ref.optional(),
  }),
  input: hypothesis,
  expected: businessExpectationSchema,
});
export const businessRegressionSetSchema = z.strictObject({
  version: z.literal(1),
  cases: z.array(businessCounterexampleSchema),
});

export type BusinessExpectation = z.infer<typeof businessExpectationSchema>;
export type BusinessCounterexample = z.infer<
  typeof businessCounterexampleSchema
>;
export type SaveBusinessCounterexample = {
  flowId: string;
  stepRef: string;
  triggerId: string;
  name: string;
  expected: BusinessExpectation;
};
export type BusinessRegressionResult = {
  id: string;
} & (
  | {
      verdict: 'matched' | 'mismatch';
      actual: BusinessExpectation;
    }
  | { verdict: 'execution_failed'; stage: 'rule' | 'scenario'; message: string }
);
