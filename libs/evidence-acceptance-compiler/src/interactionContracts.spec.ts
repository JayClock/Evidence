import { expect, it } from 'vitest';
import { digestOf } from '@evidence/model-core';
import { implementationSliceKey } from './implementationSliceSchema.js';
import {
  clientObligationId,
  implementationTaskId,
  interactionId,
} from './interactionContract.js';
import {
  generateInteractionSpecSchema,
  validateInteractionSpec,
  type InteractionSpec,
} from './interactionSpec.js';
import {
  generateImplementationPlanSchema,
  validateImplementationPlan,
  type ImplementationPlan,
} from './implementationPlan.js';
import {
  generateInteractionAcceptancePlanSchema,
  validateInteractionAcceptancePlan,
  type InteractionAcceptancePlan,
} from './interactionAcceptancePlan.js';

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
const taskId = implementationTaskId(taskIdentity);
const clientIdentity = {
  interactionId: sign,
  occurrence,
  observer: 'buyer',
  observationRef: 'show-order-total',
};
const total = clientObligationId(clientIdentity);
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
          observations: [
            {
              observationRef: 'show-order-total',
              observer: 'buyer',
              trigger: 'after-action',
              requirement: 'visible',
              factRef: 'order.total',
              target: '/total',
              expected: 4500,
              sources: [sourceSummary],
            },
          ],
          sources: [sourceSummary],
        },
      ],
    },
  };
}

function implementationPlan(): ImplementationPlan {
  return {
    kind: 'ImplementationPlan',
    source,
    data: {
      sliceKeys: [sliceKey],
      interactions: [interactionRef],
      tasks: [
        {
          ...taskIdentity,
          taskId,
          objective: 'Show the service-calculated amount after signing',
          requires: [],
          scenarioPrerequisites: [],
          resources: [],
          completionCriteria: ['Buyer sees the total'],
          obligationRefs: [{ kind: 'client', clientObligationId: total }],
          gaps: [],
          sources: [sourceSummary],
        },
      ],
      batches: [{ batchId: 'order', sliceKeys: [sliceKey], taskIds: [taskId] }],
      gaps: [],
      sources: [sourceSummary],
    },
  };
}

function interactionAcceptancePlan(): InteractionAcceptancePlan {
  return {
    kind: 'InteractionAcceptancePlan',
    source,
    data: {
      interactions: [interactionRef],
      obligationIds: [httpTotal],
      scenes: [
        {
          sceneId: 'sign-direct-order',
          interactionId: sign,
          occurrence,
          roleRefs: ['buyer'],
          prerequisites: [],
          inputs: [],
          actions: [
            { kind: 'invoke', actionRef: 'sign' },
            { kind: 'observe', clientObligationRef: total },
          ],
          clientObligationRefs: [total],
          terminationConditions: ['order-signed'],
          sources: [sourceSummary],
        },
      ],
      clientObligations: [
        {
          ...clientIdentity,
          clientObligationId: total,
          observationKind: 'value',
          timing: 'after-action',
          factRef: 'order.total',
          target: '/total',
          expected: 4500,
          sourceObligationRefs: [httpTotal],
          evidence: 'real-client',
          sources: [sourceSummary],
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
  {
    name: 'InteractionAcceptancePlan',
    fixture: interactionAcceptancePlan,
    validate: validateInteractionAcceptancePlan,
    generate: generateInteractionAcceptancePlanSchema,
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

it('keeps identities stable as references reorder or expected values change', () => {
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
  const plan = interactionAcceptancePlan();
  plan.data.clientObligations[0]!.expected = 4900;
  const [obligation] =
    validateInteractionAcceptancePlan(plan).data.clientObligations;
  expect(obligation!.clientObligationId).toBe(total);
  expect(
    clientObligationId({
      ...clientIdentity,
      occurrence: { ...occurrence, flowId: 'order-from-quotation' },
    }),
  ).not.toBe(total);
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

it('rejects platform-specific fields on client instructions', () => {
  const plan = interactionAcceptancePlan();
  Object.assign(plan.data.scenes[0]!.actions[0]!, { selector: '#sign' });
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(/selector/);
});

it('rejects repeated identities in each contract', () => {
  const spec = interactionSpec();
  spec.data.interactions.push(spec.data.interactions[0]!);
  expect(() => validateInteractionSpec(spec)).toThrow(/IDENTITY: duplicate/);
  const plan = implementationPlan();
  plan.data.tasks.push(plan.data.tasks[0]!);
  expect(() => validateImplementationPlan(plan)).toThrow(/IDENTITY: duplicate/);
  const acceptance = interactionAcceptancePlan();
  acceptance.data.clientObligations.push(acceptance.data.clientObligations[0]!);
  expect(() => validateInteractionAcceptancePlan(acceptance)).toThrow(
    /IDENTITY: duplicate/,
  );
});

it('rejects an implementation task that references an absent interaction', () => {
  const plan = implementationPlan();
  plan.data.interactions = [];
  expect(() => validateImplementationPlan(plan)).toThrow(/unknown interaction/);
});

it('rejects client obligations for absent occurrences and source obligations', () => {
  const plan = interactionAcceptancePlan();
  plan.data.interactions = [{ ...interactionRef, occurrences: [] }];
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(
    /unknown occurrence/,
  );
  plan.data.interactions = [interactionRef];
  plan.data.obligationIds = [];
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(
    /unknown source obligation/,
  );
});

it('rejects reusing a client obligation for the same occurrence ID in another flow', () => {
  const plan = interactionAcceptancePlan();
  const quotedOccurrence = { ...occurrence, flowId: 'order-from-quotation' };
  plan.data.interactions = [
    { ...interactionRef, occurrences: [occurrence, quotedOccurrence] },
  ];
  plan.data.scenes[0]!.occurrence = quotedOccurrence;
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(
    /unknown client obligation/,
  );
});

it('rejects a dangling client observation action', () => {
  const plan = interactionAcceptancePlan();
  plan.data.scenes[0]!.clientObligationRefs = [];
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(
    /unknown observation/,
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

it('requires a gap to explain an empty acceptance plan', () => {
  const plan = interactionAcceptancePlan();
  plan.data.scenes = [];
  plan.data.clientObligations = [];
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(
    /empty plan requires a reason/,
  );
  plan.data.gaps.push({
    kind: 'missing-scene',
    message: 'No compiled story',
    refs: [],
  });
  expect(validateInteractionAcceptancePlan(plan)).toEqual(plan);
});

it('keeps the client denominator when an observation or its scene is dropped', () => {
  const plan = interactionAcceptancePlan();
  plan.data.scenes[0]!.actions.pop();
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(
    /missing observation/,
  );
  plan.data.scenes = [];
  plan.data.gaps.push({ kind: 'missing-scene', message: 'No scene', refs: [] });
  expect(() => validateInteractionAcceptancePlan(plan)).toThrow(/unassigned/);
});
