import { z } from 'zod';
import {
  contractDigestSchema as digest,
  contractSourceSchema,
  equalJsonData,
  freezeContractData,
  generateContractSchema,
  readVersionedContract,
} from '@evidence/schema';
import { digestOf } from '@evidence/model-core';
import { acceptanceTiers } from './types.js';

const id = z.string().min(1);
const url = z.url({ protocol: /^https?$/ });
const taskTypes = [
  'model-check',
  'managed-artifacts',
  'api-compatibility',
  'acceptance',
  'contract-fuzz',
  'implementation-assets',
  'report',
] as const;
const stage = z.enum([
  'contract',
  'acceptance',
  'regression',
  'dod',
  'contract-fuzz',
  'implementation-assets',
]);
type Stage = z.infer<typeof stage>;
export const verificationSourceSchema = z.union([
  contractSourceSchema,
  z.strictObject({
    kind: z.literal('acceptance-suite'),
    modelId: id,
    artifactDigest: digest,
    policyDigest: digest,
  }),
]);
const revision = z.strictObject({
  source: verificationSourceSchema,
  inputDigest: digest,
});
const scope = z.strictObject({
  contextRef: id.optional(),
  tiers: z.array(z.enum(acceptanceTiers)).optional(),
  filter: id.optional(),
  tags: z.array(id).optional(),
  rules: z.array(id).optional(),
  exactFlowId: id.optional(),
  selectionDigest: digest,
});
const task = z.strictObject({
  taskId: z.enum(taskTypes),
  requires: z.array(z.enum(taskTypes)),
  inputs: z.array(z.enum(['candidate', 'baseline', 'target'])),
  applicability: z.enum(['applicable', 'not-applicable', 'missing-input']),
  reason: id.optional(),
  required: z.boolean(),
  obligations: z.array(id),
});
const registry = {
  contract: ['model-check', 'managed-artifacts', 'api-compatibility', 'report'],
  acceptance: ['acceptance', 'report'],
  regression: ['acceptance', 'report'],
  dod: ['acceptance', 'report'],
  'contract-fuzz': ['contract-fuzz', 'report'],
  'implementation-assets': ['implementation-assets', 'report'],
} as const satisfies Record<Stage, readonly z.infer<typeof task>['taskId'][]>;
export const verificationPlanSchema = z.strictObject({
  kind: z.literal('VerificationPlan'),
  schemaVersion: z.literal(1),
  source: verificationSourceSchema,
  data: z.strictObject({
    stage,
    candidate: revision,
    baseline: revision.optional(),
    baselineRequired: z.boolean(),
    target: url.optional(),
    delegatedTargets: z.record(id, url).optional(),
    scope,
    policy: z.strictObject({
      allowPending: z.boolean(),
      strictDrift: z.boolean(),
      bail: z.boolean().optional(),
      concurrency: z.int().positive(),
    }),
    tasks: z.array(task).min(1),
    output: z.literal('ValidationReport'),
  }),
});
export type VerificationPlan = z.infer<typeof verificationPlanSchema>;
export type VerificationScope = z.infer<typeof scope>;
export type VerificationTask = z.infer<typeof task>;

const checkedPlans = new WeakMap<VerificationPlan, string | undefined>();

export function requireVerifiedPlan(plan: VerificationPlan): void {
  if (!checkedPlans.has(plan))
    throw new Error(
      'VERIFICATION_PLAN_UNCHECKED: read the plan against its execution authority first',
    );
}

export function verificationPlanDigest(plan: VerificationPlan): string {
  const checked = checkedPlans.get(plan);
  if (checked !== undefined) return checked;
  const digest = digestOf(plan);
  if (checkedPlans.has(plan)) checkedPlans.set(plan, digest);
  return digest;
}

export interface VerificationAuthority {
  authorizedTargets: ReadonlySet<string>;
  candidate: VerificationPlan['data']['candidate'];
  baseline?: VerificationPlan['data']['baseline'];
  acceptanceObligations?: readonly string[];
}

export function readVerificationPlan(
  input: unknown,
  authority: VerificationAuthority,
): VerificationPlan {
  const plan = readVersionedContract(
    verificationPlanSchema,
    input,
    'VERIFICATION_PLAN_SHAPE',
  );
  const { data, source } = plan;
  const fail = (code: string, message: string): never => {
    throw new Error(`VERIFICATION_PLAN_${code}: ${message}`);
  };
  if (
    !equalJsonData(data.candidate, authority.candidate) ||
    !equalJsonData(source, {
      ...data.candidate.source,
      policyDigest: digestOf({
        policy: data.policy,
        stage: data.stage,
        baselineRequired: data.baselineRequired,
      }),
    })
  )
    fail('SOURCE', 'candidate or policy identity mismatch');
  if (
    !equalJsonData(data.baseline, authority.baseline) ||
    (data.baseline &&
      data.baseline.source.modelId !== data.candidate.source.modelId) ||
    ((data.baseline || data.baselineRequired) &&
      !['contract', 'regression', 'dod'].includes(data.stage))
  )
    fail('BASELINE', 'invalid or unbound baseline');
  for (const target of [
    ...(data.target ? [data.target] : []),
    ...Object.values(data.delegatedTargets ?? {}),
  ]) {
    const address = new URL(target);
    if (
      /[{}\\\s]/.test(target) ||
      address.username ||
      address.password ||
      address.search ||
      address.hash ||
      target.includes('#') ||
      !authority.authorizedTargets.has(target)
    )
      fail('TARGET', 'target is not authorized');
  }
  if (data.delegatedTargets && (!data.target || !data.scope.contextRef))
    fail('TARGET', 'delegated targets require a scoped primary target');
  if (data.policy.allowPending && data.stage !== 'dod')
    fail('POLICY', 'pending handling is only applicable to DoD');
  const byId = new Map(data.tasks.map((task) => [task.taskId, task]));
  if (byId.size !== data.tasks.length) fail('TASK', 'duplicate task identity');
  const obligations = new Set<string>();
  for (const task of data.tasks) {
    if (
      new Set(task.requires).size !== task.requires.length ||
      new Set(task.inputs).size !== task.inputs.length
    )
      fail('TASK', `duplicate reference in ${task.taskId}`);
    if (task.requires.some((dependency) => !byId.has(dependency)))
      fail('DEPENDENCY', `unknown dependency in ${task.taskId}`);
    for (const obligation of task.obligations) {
      if (obligations.has(obligation))
        fail('OBLIGATION', `duplicate obligation ${obligation}`);
      obligations.add(obligation);
    }
  }
  // Each dependency must be available before its consumer in execution order.
  const visiting = new Set<string>();
  const visited = new Set<string>();
  function visit(task: VerificationTask) {
    if (visited.has(task.taskId)) return;
    if (visiting.has(task.taskId))
      fail('CYCLE', `dependency cycle at ${task.taskId}`);
    visiting.add(task.taskId);
    for (const dependency of task.requires) visit(byId.get(dependency)!);
    visiting.delete(task.taskId);
    visited.add(task.taskId);
  }
  data.tasks.forEach(visit);
  const positions = new Map(
    data.tasks.map(({ taskId }, index) => [taskId, index]),
  );
  if (
    data.tasks.some((task, index) =>
      task.requires.some((dependency) => positions.get(dependency)! >= index),
    )
  )
    fail('ORDER', 'dependency must precede its consumer');
  const expected = tasksOf(data, authority.acceptanceObligations ?? []);
  if (!equalJsonData(data.tasks, expected))
    fail(
      'TASK',
      'task catalogue, inputs or applicability differs from the selected gate',
    );
  freezeContractData(plan);
  checkedPlans.set(plan, undefined);
  return plan;
}

function tasksOf(
  data: Omit<VerificationPlan['data'], 'tasks' | 'output'>,
  acceptanceObligations: readonly string[],
): VerificationTask[] {
  const baseline = data.baseline
    ? 'applicable'
    : data.baselineRequired
      ? 'missing-input'
      : 'not-applicable';
  const target = data.target ? 'applicable' : 'missing-input';
  const execution =
    data.baselineRequired && !data.baseline ? 'missing-input' : target;
  const active = { applicability: 'applicable', required: true } as const;
  const byType = {
    'model-check': {
      ...active,
      requires: [],
      inputs: ['candidate'],
      obligations: ['strict-model-check'],
    },
    'managed-artifacts': {
      ...active,
      requires: ['model-check'],
      inputs: ['candidate'],
      obligations: ['managed-artifacts-current'],
    },
    'api-compatibility': {
      required: baseline !== 'not-applicable',
      applicability: baseline,
      requires: ['managed-artifacts'],
      inputs: ['candidate', 'baseline'],
      obligations: ['api-compatible'],
      ...(!data.baseline && {
        reason: data.baselineRequired
          ? 'Required baseline is missing'
          : 'First release has no baseline',
      }),
    },
    acceptance: {
      ...active,
      applicability: execution,
      requires: [],
      inputs: [
        'candidate',
        ...(data.baseline || data.baselineRequired
          ? ['baseline' as const]
          : []),
        'target',
      ],
      obligations: [...acceptanceObligations],
      ...(execution === 'missing-input' && {
        reason:
          data.baselineRequired && !data.baseline
            ? 'Required baseline is missing'
            : 'Authorized target is missing',
      }),
    },
    'contract-fuzz': {
      ...active,
      applicability: target,
      requires: [],
      inputs: ['candidate', 'target'],
      obligations: ['contract-fuzz'],
      ...(!data.target && { reason: 'Authorized target is missing' }),
    },
    'implementation-assets': {
      ...active,
      requires: [],
      inputs: ['candidate'],
      obligations: ['implementation-assets-current'],
    },
    report: {
      ...active,
      required: false,
      requires: registry[data.stage].filter((kind) => kind !== 'report'),
      inputs: ['candidate'],
      obligations: [],
    },
  } satisfies Record<
    VerificationTask['taskId'],
    Omit<VerificationTask, 'taskId'>
  >;
  return registry[data.stage].map((taskId) => ({ taskId, ...byType[taskId] }));
}

export function buildVerificationPlan(
  input: Omit<VerificationPlan['data'], 'tasks' | 'output'>,
  authority: VerificationAuthority,
): VerificationPlan {
  return readVerificationPlan(
    {
      kind: 'VerificationPlan',
      schemaVersion: 1,
      source: {
        ...input.candidate.source,
        policyDigest: digestOf({
          policy: input.policy,
          stage: input.stage,
          baselineRequired: input.baselineRequired,
        }),
      },
      data: {
        ...input,
        output: 'ValidationReport',
        tasks: tasksOf(input, authority.acceptanceObligations ?? []),
      },
    },
    authority,
  );
}

export const generateVerificationPlanSchema = () =>
  generateContractSchema('verification-plan', verificationPlanSchema);
