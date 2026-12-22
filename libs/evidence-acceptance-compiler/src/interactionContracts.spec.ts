import { expect, it } from 'vitest';
import { digestOf } from '@evidence/model-core';
import { implementationSliceKey } from './implementationSliceSchema.js';
import { implementationTaskId, interactionId } from './interactionContract.js';
import {
  generateInteractionSpecSchema,
  validateInteractionSpec,
  type InteractionSpec,
} from './interactionSpec.js';
import {
  generateImplementationPlanSchema,
  validateImplementationPlan,
  type ImplementationPlan,
  type ImplementationTask,
} from './implementationPlan.js';

const occurrence = { flowId: 'direct-order', occurrenceId: 'order#sign' };
const sliceKey = implementationSliceKey({
  contextRef: 'purchase',
  capabilityRef: 'order',
  kind: 'write',
});
const source = {
  kind: 'workspace' as const,
  modelId: 'purchase',
  modelDigest: digestOf('model'),
  policyDigest: digestOf('policy'),
};
const sourceSummary = {
  kind: 'story' as const,
  ref: 'direct-order',
  pointer: '#/steps/0',
};
const interactionIdentity = { sliceKey, action: 'sign', roleRefs: ['buyer'] };
const sign = interactionId(interactionIdentity);
const interactionRef = {
  interactionId: sign,
  sliceKey,
  occurrences: [occurrence],
};
const taskIdentity = {
  responsibility: 'client' as const,
  sliceKey,
  operationRefs: ['order.sign'],
  interactionRefs: [sign],
  occurrences: [occurrence],
};
const httpTotal = 'direct-order/order%23sign/json-equal/%2Ftotal';

function interactionSpec(): InteractionSpec {
  return {
    kind: 'InteractionSpec',
    source,
    data: {
      sliceKey,
      summary: 'Order signing',
      interactions: [
        {
          interactionId: sign,
          action: 'sign',
          roleRefs: ['buyer'],
          intent: 'Sign the purchase order',
          prerequisites: [],
          operationRefs: ['order.sign'],
          occurrences: [occurrence],
          inputs: [],
          outcomes: [
            { kind: 'accepted', factRef: 'order.total', source: 'service' },
          ],
          failures: [
            {
              failureRef: 'invalid-line',
              kind: 'field',
              pointer: '/line~1item~0id',
              reason: 'Line item is missing',
              recoveryRefs: [],
              stop: true,
            },
          ],
          sources: [sourceSummary],
        },
      ],
    },
  };
}

function implementationPlan(): ImplementationPlan {
  const tasks: ImplementationTask[] = (
    ['client', 'service', 'verification'] as const
  ).map((responsibility) => ({
    ...taskIdentity,
    responsibility,
    taskId: implementationTaskId({ ...taskIdentity, responsibility }),
    objective: 'Sign the order with a service-calculated amount',
    requires:
      responsibility === 'verification'
        ? [implementationTaskId({ ...taskIdentity, responsibility: 'service' })]
        : [],
    scenarioPrerequisites: [],
    resources: [],
    completionCriteria:
      responsibility === 'verification'
        ? [httpTotal]
        : taskIdentity.operationRefs,
    obligationRefs:
      responsibility === 'client'
        ? []
        : [{ kind: 'acceptance', obligationId: httpTotal }],
    gaps: [],
    sources: [sourceSummary],
  }));
  return {
    kind: 'ImplementationPlan',
    source,
    data: {
      sliceKeys: [sliceKey],
      interactions: [interactionRef],
      tasks,
      batches: [
        {
          batchId: 'order',
          sliceKeys: [sliceKey],
          taskIds: tasks.map(({ taskId }) => taskId),
        },
      ],
      gaps: [],
      sources: [sourceSummary],
    },
  };
}

const contracts = [
  {
    name: 'InteractionSpec',
    fixture: interactionSpec,
    validate: validateInteractionSpec,
    generate: generateInteractionSpecSchema,
  },
  {
    name: 'ImplementationPlan',
    fixture: implementationPlan,
    validate: validateImplementationPlan,
    generate: generateImplementationPlanSchema,
  },
];

it.each(contracts)(
  'round-trips $name and emits a strict JSON Schema',
  ({ fixture, validate, generate }) => {
    const contract = fixture();
    expect(validate(JSON.parse(JSON.stringify(contract)))).toEqual(contract);
    expect(generate()).toMatchObject({
      additionalProperties: false,
      properties: { kind: { const: contract.kind } },
    });
  },
);

it('keeps business identities stable as references reorder', () => {
  const action = { ...interactionIdentity, roleRefs: ['buyer', 'approver'] };
  expect(interactionId({ ...action, roleRefs: ['approver', 'buyer'] })).toBe(
    interactionId(action),
  );
  expect(interactionId({ ...action, branchRef: 'rejected' })).not.toBe(
    interactionId(action),
  );
  const task = { ...taskIdentity, operationRefs: ['order.sign', 'order.read'] };
  expect(
    implementationTaskId({
      ...task,
      operationRefs: ['order.read', 'order.sign'],
    }),
  ).toBe(implementationTaskId(task));
  expect(implementationTaskId({ ...task, responsibility: 'service' })).not.toBe(
    implementationTaskId(task),
  );
});

it.each(contracts)('rejects unknown keys in $name', ({ fixture, validate }) => {
  const contract = fixture();
  expect(() => validate({ ...contract, schemaVersion: 1 })).toThrow(
    /schemaVersion/,
  );
  expect(() =>
    validate({ ...contract, data: { ...contract.data, extra: true } }),
  ).toThrow(/extra/);
});

it('rejects retired UI declarations and obligation references', () => {
  const spec = interactionSpec();
  Object.assign(spec.data.interactions[0]!, { observations: [] });
  expect(() => validateInteractionSpec(spec)).toThrow(/observations/);
  const plan = implementationPlan();
  Object.assign(plan.data.tasks[0]!, {
    obligationRefs: [
      {
        kind: 'client',
        clientObligationId: `client-obligation-${'a'.repeat(64)}`,
      },
    ],
  });
  expect(() => validateImplementationPlan(plan)).toThrow(/obligationRefs/);
});

it('rejects repeated identities in each contract', () => {
  const spec = interactionSpec();
  spec.data.interactions.push(spec.data.interactions[0]!);
  expect(() => validateInteractionSpec(spec)).toThrow(/IDENTITY: duplicate/);
  const plan = implementationPlan();
  plan.data.tasks.push(plan.data.tasks[0]!);
  expect(() => validateImplementationPlan(plan)).toThrow(/IDENTITY: duplicate/);
});

it('rejects an implementation task that references an absent interaction', () => {
  const plan = implementationPlan();
  plan.data.interactions = [];
  expect(() => validateImplementationPlan(plan)).toThrow(/unknown interaction/);
});

it('keeps client work outside the direct and transitive service verification dependencies', () => {
  const plan = implementationPlan();
  const [client, service, verification] = plan.data.tasks;
  verification!.requires.push(client!.taskId);
  expect(() => validateImplementationPlan(plan)).toThrow(
    /IMPLEMENTATION_PLAN_DEPENDENCY/,
  );
  verification!.requires = [client!.taskId];
  expect(() => validateImplementationPlan(plan)).toThrow(
    /IMPLEMENTATION_PLAN_DEPENDENCY/,
  );
  verification!.requires = [service!.taskId];
  service!.requires.push(client!.taskId);
  expect(() => validateImplementationPlan(plan)).toThrow(
    /IMPLEMENTATION_PLAN_DEPENDENCY/,
  );
});

it('does not assign executable HTTP obligations to frontend tasks', () => {
  const plan = implementationPlan();
  const [client, service] = plan.data.tasks;
  client!.obligationRefs = service!.obligationRefs;
  expect(() => validateImplementationPlan(plan)).toThrow(
    /cannot own HTTP obligations/,
  );
});

it('rejects invalid field and source JSON Pointer escapes', () => {
  const spec = interactionSpec();
  const interaction = spec.data.interactions[0]!;
  Object.assign(interaction.failures[0]!, { pointer: '/line~2item' });
  expect(() => validateInteractionSpec(spec)).toThrow(/pointer/);
  interaction.failures = [];
  interaction.sources = [{ ...sourceSummary, pointer: '#/steps~2/0' }];
  expect(() => validateInteractionSpec(spec)).toThrow(/pointer/);
});

it('requires business gaps for empty verification tasks and plans', () => {
  const plan = implementationPlan();
  const verification = plan.data.tasks[2]!;
  verification.obligationRefs = [];
  verification.completionCriteria = [];
  expect(() => validateImplementationPlan(plan)).toThrow(/no HTTP obligations/);
  plan.data.tasks = [];
  plan.data.batches = [];
  plan.data.interactions = [];
  plan.data.sliceKeys = [];
  expect(() => validateImplementationPlan(plan)).toThrow(
    /no HTTP verification/,
  );
  plan.data.gaps.push({
    kind: 'missing-source',
    message: 'No compiled story',
    refs: [],
  });
  expect(validateImplementationPlan(plan)).toEqual(plan);
});
