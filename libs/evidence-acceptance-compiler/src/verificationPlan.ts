import { z } from 'zod';
import {
  contractDigestSchema as digest,
  contractSourceSchema,
  equalJsonData,
  freezeContractData,
  generateContractSchema,
  readContract,
} from '@evidence/schema';
import { digestOf } from '@evidence/model-core';
import { clientObligationIdSchema } from './interactionContract.js';
import { implementationOccurrenceSchema } from './implementationIdentity.js';
import { acceptanceTiers } from './types.js';
import {
  requireDefaultProduct,
  resolveDefaultProducts,
  verificationStages,
  verificationTaskIds,
  type DefaultProduct,
} from './defaultProducts.js';

const id = z.string().min(1);
const url = z.url({ protocol: /^https?$/ });
const stage = z.enum(verificationStages);
type VerificationStage = (typeof verificationStages)[number];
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
  fuzz: z
    .strictObject({
      mode: z.enum(['negative', 'all']),
      maxExamples: z.int().positive(),
      seed: z.int().nonnegative().optional(),
    })
    .optional(),
  tiers: z.array(z.enum(acceptanceTiers)).optional(),
  filter: id.optional(),
  tags: z.array(id).optional(),
  rules: z.array(id).optional(),
  exactFlowId: id.optional(),
  selectionDigest: digest,
});
const task = z.strictObject({
  taskId: z.enum(verificationTaskIds),
  requires: z.array(z.enum(verificationTaskIds)),
  inputs: z.array(z.enum(['candidate', 'baseline', 'target', 'identity'])),
  applicability: z.enum(['applicable', 'not-applicable', 'missing-input']),
  reason: id.optional(),
  required: z.boolean(),
  obligations: z.array(id),
  capability: z.literal('openapi.contract-fuzz').optional(),
});
const verificationProducts = resolveDefaultProducts('verify');

// The executable stages known by the current CLI, runner and workflow.
const currentVerification = {
  'model-check': { implementation: 'cli.check', stages: ['contract'] },
  'managed-artifacts': {
    implementation: 'pipeline.verifyWorkspaceDeliverables',
    stages: ['contract'],
  },
  'api-compatibility': {
    implementation: 'cli.diff.oasdiff',
    stages: ['contract'],
  },
  acceptance: {
    implementation: 'acceptance.playwright',
    stages: ['acceptance', 'regression', 'dod'],
  },
  client: { implementation: 'client.playwright', stages: ['client'] },
  'contract-fuzz': {
    implementation: 'cli.schemathesis',
    stages: ['contract-fuzz'],
  },
  'implementation-assets': {
    implementation: 'implementation-assets',
    stages: ['implementation-assets'],
  },
  report: { implementation: 'verification.report', stages: verificationStages },
} as const satisfies Partial<
  Record<
    z.infer<typeof task>['taskId'],
    {
      implementation: string;
      stages: readonly VerificationStage[];
    }
  >
>;

export function requireVerificationProducts(
  stage: VerificationStage,
  products: readonly Extract<
    DefaultProduct,
    { phase: 'verify' }
  >[] = verificationProducts,
) {
  const selected = products.filter(
    (product): product is Extract<DefaultProduct, { phase: 'verify' }> =>
      product.phase === 'verify' && product.stages.includes(stage),
  );
  const current = selected.filter(
    ({ availability }) => availability === 'current',
  );
  const expected = Object.entries(currentVerification).filter(
    ([, registration]) =>
      (registration.stages as readonly string[]).includes(stage),
  );
  for (const [task, { implementation, stages }] of expected) {
    const product = requireDefaultProduct(
      'verify',
      `verify.${task}`,
      implementation,
      products,
    );
    if (product.task !== task || !equalJsonData(product.stages, stages))
      throw new Error(
        `DEFAULT_PRODUCT_REGISTRATION: verify.${task} has a mismatched task or stage`,
      );
  }
  if (current.length !== expected.length)
    throw new Error(
      `DEFAULT_PRODUCT_REGISTRATION: unexpected current verifier for ${stage}`,
    );
  return selected;
}
export const verificationPlanSchema = z.strictObject({
  kind: z.literal('VerificationPlan'),
  source: verificationSourceSchema,
  data: z.strictObject({
    stage,
    candidate: revision,
    baseline: revision.optional(),
    baselineRequired: z.boolean(),
    target: url.optional(),
    client: z
      .strictObject({
        specificationDigest: digest,
        bindingDigest: digest.optional(),
        build: z.strictObject({ id, version: id, digest }).optional(),
        selection: z.array(
          z.strictObject({
            obligationId: clientObligationIdSchema,
            sceneId: id,
            observationRef: id,
            occurrence: implementationOccurrenceSchema,
          }),
        ),
      })
      .optional(),
    delegatedTargets: z.record(id, url).optional(),
    scope,
    policy: z.strictObject({
      allowPending: z.boolean(),
      strictDrift: z.boolean(),
      bail: z.boolean().optional(),
      gatePrerequisites: z.literal(true).optional(),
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
  client?: VerificationPlan['data']['client'];
  executionIdentity?: 'available' | 'missing';
}

export function readVerificationPlan(
  input: unknown,
  authority: VerificationAuthority,
): VerificationPlan {
  const plan = readContract(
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
  if (
    (data.stage === 'client') !== Boolean(data.client) ||
    !equalJsonData(data.client, authority.client) ||
    (data.client && (data.delegatedTargets || data.policy.concurrency !== 1))
  )
    fail(
      'CLIENT',
      'client application, deployment or selection differs from authority',
    );
  if (data.delegatedTargets && (!data.target || !data.scope.contextRef))
    fail('TARGET', 'delegated targets require a scoped primary target');
  if (data.scope.fuzz && data.stage !== 'contract-fuzz')
    fail('POLICY', 'Fuzz options require contract-fuzz');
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
  const expected = tasksOf(data, authority);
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
  { acceptanceObligations = [], executionIdentity }: VerificationAuthority,
): VerificationTask[] {
  const selected = requireVerificationProducts(data.stage);
  const tasks = new Map<string, VerificationTask['taskId']>();
  return selected.map((product) => {
    const { id, task: taskId, applicability } = product;
    const requires =
      taskId === 'report'
        ? [...tasks.values()]
        : product.requires.map((dependency) => {
            const task = tasks.get(dependency);
            if (!task)
              throw new Error(
                `DEFAULT_PRODUCT_DEPENDENCY: ${id} requires ${dependency}`,
              );
            return task;
          });
    // The report is a terminal consumer even when an observation is missing.
    tasks.set(id, taskId);
    const inputs: VerificationTask['inputs'] = ['candidate'];
    let status: VerificationTask['applicability'] = 'applicable';
    let reason: string | undefined;
    if (
      applicability === 'baseline-policy' ||
      (applicability === 'acceptance-selection' &&
        (data.baseline || data.baselineRequired))
    ) {
      inputs.push('baseline');
      if (!data.baseline) {
        status = data.baselineRequired ? 'missing-input' : 'not-applicable';
        reason = data.baselineRequired
          ? 'Required baseline is missing'
          : 'First release has no baseline';
      }
    }
    if (product.authorization === 'explicit-execution') {
      inputs.push('target');
      if (!data.target && !reason) reason = 'Authorized target is missing';
      if (applicability === 'acceptance-selection' && executionIdentity) {
        inputs.push('identity');
        if (executionIdentity === 'missing' && !reason)
          reason = 'Required execution identity is missing';
      }
      if (taskId === 'client' && !reason) {
        if (!data.client?.bindingDigest || !data.client.build)
          reason = 'Required client binding or application build is missing';
        else if (executionIdentity !== 'available')
          reason = 'Required execution identity is missing';
        else if (!data.client.selection.length)
          reason = 'No client scenario selected';
      }
      if (reason) status = 'missing-input';
    }
    const obligations = {
      'model-check': ['strict-model-check'],
      'managed-artifacts': ['managed-artifacts-current'],
      'api-compatibility': ['api-compatible'],
      acceptance: acceptanceObligations,
      client:
        data.client?.selection.map(({ obligationId }) => obligationId) ?? [],
      'contract-fuzz': ['contract-fuzz'],
      'implementation-assets': ['implementation-assets-current'],
      report: [],
    }[taskId];
    return {
      taskId,
      requires,
      inputs,
      required: taskId !== 'report' && status !== 'not-applicable',
      applicability: status,
      obligations: [...obligations],
      ...(taskId === 'contract-fuzz' && {
        capability: 'openapi.contract-fuzz' as const,
      }),
      ...(reason && { reason }),
    };
  });
}

export function buildVerificationPlan(
  input: Omit<VerificationPlan['data'], 'tasks' | 'output'>,
  authority: VerificationAuthority,
): VerificationPlan {
  return readVerificationPlan(
    {
      kind: 'VerificationPlan',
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
        tasks: tasksOf(input, authority),
      },
    },
    authority,
  );
}

export const generateVerificationPlanSchema = () =>
  generateContractSchema('verification-plan', verificationPlanSchema);
