import { expect, it, vi } from 'vitest';
import { acceptanceObligationId } from './acceptancePlan.js';
import type { AcceptanceObligation } from './acceptancePlanSchema.js';
import type { ImplementationTask } from './implementationPlan.js';
import type { ImplementationContext } from './implementationSlices.js';
import {
  implementationOccurrenceKey,
  type ImplementationOccurrence,
} from './implementationIdentity.js';
import {
  type ImplementationCase,
  type ImplementationSlice,
} from './implementationSliceSchema.js';
import { implementationView } from './implementationViews.js';
import {
  clientObligationId,
  implementationTaskId,
  interactionId,
} from './interactionContract.js';
import type { ClientObligation } from './interactionAcceptancePlan.js';
import type { Interaction } from './interactionSpec.js';

const direct = { flowId: 'direct', occurrenceId: 'sign' };
const quoted = { flowId: 'quoted', occurrenceId: 'sign' };
const quote = { flowId: 'quoted', occurrenceId: 'quote' };
const check = { flowId: 'quoted', occurrenceId: 'lookup' };
const prefix = { flowId: 'quoted-forbidden', occurrenceId: 'sign' };
const conflict = { flowId: 'quoted-conflict', occurrenceId: 'sign' };
const blocked = { flowId: 'quoted', occurrenceId: 'confirm' };
const sliceKey = `cap-order-${'a'.repeat(64)}`;
const signOperation = {
  routeId: 'order.sign',
  operationId: 'signOrder',
  method: 'POST',
  path: '/orders',
  entityRef: 'order',
};
const readOperation = {
  routeId: 'order.read',
  operationId: 'readOrder',
  method: 'GET',
  path: '/orders/{id}',
  entityRef: 'order',
};
const storySource = {
  kind: 'story',
  ref: 'order-story',
  pointer: '#/steps/1',
} as const;
const ruleSource = { file: 'rules/order.json', pointer: '#' };

function caseAt(
  occurrence: ImplementationOccurrence,
  total: number,
): ImplementationCase {
  const assertion = {
    kind: 'json-equal',
    target: '$["total"]',
    expected: total,
  } as const;
  const origin = {
    kind: 'story',
    storyId: occurrence.flowId,
    stepRef: occurrence.occurrenceId,
  } as const;
  const obligation: AcceptanceObligation = {
    ...occurrence,
    obligationId: acceptanceObligationId(
      occurrence.flowId,
      occurrence.occurrenceId,
      assertion,
    ),
    operationId: signOperation.operationId,
    assertion,
    origin,
    requires: ['response.json.equal'],
  };
  return {
    ...occurrence,
    tier: 'happy',
    origin: 'authored',
    initialCredentials: [],
    dependsOn: [],
    seeds: [],
    step: {
      occurrenceId: occurrence.occurrenceId,
      route: {
        ...signOperation,
        method: 'POST',
        id: signOperation.routeId,
        itemPath: '/orders/{id}',
        parameterEntityRefs: {},
      },
      actingRoleRef: 'buyer',
      asOf: '2026-07-05T12:00:00Z',
      contextRef: 'orders',
      inputs: {},
      captures: {},
      parameters: {},
      requiredLinkRels: [],
      assertions: { total },
      status: occurrence === quoted ? 202 : occurrence === conflict ? 409 : 201,
      dependencies: occurrence === quoted ? [quote.occurrenceId] : [],
      navigation:
        occurrence === quoted
          ? {
              kind: 'follow-hal',
              fromStepRef: quote.occurrenceId,
              rel: 'ev:sign',
            }
          : { kind: 'entry', path: '/orders' },
      provenance: origin,
    },
    obligations: [obligation],
    calculations: [
      { ruleRef: 'rule.total', field: 'total', display: 'quantity × price' },
    ],
  };
}

const directCase = caseAt(direct, 4500);
const quotedCase = caseAt(quoted, 15000);
const conflictCase = { ...caseAt(conflict, 15000), negativeOf: quoted };
const [directHttp] = directCase.obligations;
const [quotedHttp] = quotedCase.obligations;
const observation = {
  observationRef: 'total-visible',
  observer: 'buyer',
  trigger: 'after-action',
  requirement: 'visible',
  factRef: 'order.total',
  sources: [storySource],
} as const;
const interaction: Interaction = {
  interactionId: interactionId({
    sliceKey,
    action: 'signOrder',
    roleRefs: ['buyer'],
  }),
  action: 'signOrder',
  roleRefs: ['buyer'],
  intent: 'Sign an order',
  prerequisites: [quote.occurrenceId, check.occurrenceId],
  operationRefs: [signOperation.operationId],
  occurrences: [direct, quoted],
  inputs: [
    {
      fieldRef: 'total',
      source: 'service',
      valueType: 'money-minor',
      required: false,
      writable: false,
    },
  ],
  outcomes: [
    { kind: 'accepted', factRef: 'order', source: 'service' },
    { kind: 'pending', factRef: 'order', source: 'service' },
  ],
  failures: [
    {
      kind: 'conflict',
      failureRef: implementationOccurrenceKey(conflict),
      reason: 'HTTP 409',
      recoveryRefs: [],
      stop: true,
    },
  ],
  observations: [{ ...observation, sources: [storySource] }],
  sources: [storySource],
};

function observedTotal(
  occurrence: ImplementationOccurrence,
  source: AcceptanceObligation,
): ClientObligation {
  const identity = {
    interactionId: interaction.interactionId,
    occurrence,
    observer: observation.observer,
    observationRef: observation.observationRef,
  };
  return {
    ...identity,
    clientObligationId: clientObligationId(identity),
    observationKind: 'value',
    timing: 'after-action',
    factRef: observation.factRef,
    expected: source.assertion.expected,
    sourceObligationRefs: [source.obligationId],
    evidence: 'real-client',
    sources: [storySource],
  };
}

const directClient = observedTotal(direct, directHttp!);
const quotedClient = observedTotal(quoted, quotedHttp!);
const source = {
  kind: 'live',
  modelId: 'orders',
  modelDigest: 'model',
  policyDigest: 'policy',
} as const;
const quotedGap = {
  kind: 'missing-scene',
  message: 'Quote lookup needs an executable observation',
  refs: [interaction.interactionId, implementationOccurrenceKey(quoted)],
} as const;
const blockedGap = {
  kind: 'uncompiled',
  message: 'Confirm cannot compile before the quotation is accepted',
  refs: [blocked.flowId, implementationOccurrenceKey(blocked)],
} as const;
const rule = {
  id: 'rule.total',
  source: ruleSource,
  definition: { expression: 'quantity * price' },
  reads: [],
  unknownReads: [],
};
const card = {
  kind: 'ImplementationSlice',
  source: {
    kind: 'model',
    modelId: 'orders',
    contentDigest: 'card',
    policyDigest: 'policy',
  },
  data: {
    sliceKey,
    identity: { contextRef: 'sales', capabilityRef: 'order', kind: 'write' },
    summary: 'Order',
    dependsOn: [],
    coverage: {
      status: 'exercised',
      unexercisedRouteIds: [readOperation.routeId],
    },
    operations: [signOperation, readOperation].map((operation) => ({
      ...operation,
      contract: {
        ruleRefs: { derivations: operation === signOperation ? [rule.id] : [] },
        outputFields: [],
      },
    })),
    supportingReads: [],
    navigation: [],
    asyncSeams: [],
    requestLifecycles: [],
    skippedDerivations: [],
    rules: [rule],
    cases: [directCase, quotedCase, conflictCase],
    derivedPrefixes: [
      {
        ...prefix,
        routeId: signOperation.routeId,
        failureOccurrenceId: 'reject',
        checkRefs: [0],
      },
    ],
    prefixChecks: [
      {
        assertion: { kind: 'status', expected: 201 },
        origin: directHttp!.origin,
        requires: ['response.status'],
      },
    ],
    interactions: [interaction],
  },
} as unknown as ImplementationSlice;

const tasks: ImplementationTask[] = (
  ['client', 'service', 'verification'] as const
).map((responsibility) => {
  const scope = {
    responsibility,
    sliceKey,
    operationRefs: [signOperation.operationId],
    interactionRefs: [interaction.interactionId],
    occurrences:
      responsibility === 'verification'
        ? [direct, quoted, prefix]
        : [direct, quoted],
  };
  return {
    ...scope,
    taskId: implementationTaskId(scope),
    objective: 'Sign an order',
    scenarioPrerequisites: [{ occurrence: quoted, requires: [quote, check] }],
    requires: [],
    resources: ['order'],
    completionCriteria:
      responsibility === 'client'
        ? [directClient.clientObligationId, quotedClient.clientObligationId]
        : [],
    obligationRefs:
      responsibility === 'client'
        ? [directClient, quotedClient].map(({ clientObligationId }) => ({
            kind: 'client',
            clientObligationId,
          }))
        : [directHttp!, quotedHttp!].map(({ obligationId }) => ({
            kind: 'acceptance',
            obligationId,
          })),
    gaps: [],
    sources: [storySource],
  };
});
const readTask = {
  ...tasks[1]!,
  occurrences: [],
  operationRefs: [readOperation.operationId],
  interactionRefs: [],
  scenarioPrerequisites: [],
  obligationRefs: [],
};
readTask.taskId = implementationTaskId(readTask);

const uncompiledStep = {
  status: 'frontier',
  stepKey: blocked.occurrenceId,
  stepId: 'confirm',
  stepSequence: 2,
  ownGaps: [],
} as const;
const context = {
  source,
  planDigest: 'plan',
  slices: [card],
  storyReadiness: [{ storyId: blocked.flowId, steps: [uncompiledStep] }],
  implementationPlan: {
    data: { tasks: [...tasks, readTask], gaps: [blockedGap] },
  },
  interactionAcceptancePlan: {
    data: {
      clientObligations: [directClient, quotedClient],
      obligationIds: [directHttp!.obligationId, quotedHttp!.obligationId],
      scenes: [directClient, quotedClient].map((obligation) => ({
        sceneId: `scene-${obligation.occurrence.flowId}`,
        interactionId: interaction.interactionId,
        occurrence: obligation.occurrence,
        roleRefs: ['buyer'],
        prerequisites:
          obligation === quotedClient ? interaction.prerequisites : [],
        inputs: [],
        actions: [{ kind: 'invoke', actionRef: 'signOrder' }],
        clientObligationRefs: [obligation.clientObligationId],
        terminationConditions: ['order.total'],
        sources: [storySource],
      })),
      gaps: [quotedGap],
    },
  },
} as unknown as ImplementationContext;

it('scopes shared tasks, prerequisites, observations, and gaps by the exact instance pair', () => {
  const verify = vi.fn(() => 'verification');
  const frontend = implementationView(
    context,
    { target: direct, audience: 'frontend' },
    verify,
  );
  const backend = implementationView(
    context,
    { target: quoted, audience: 'backend' },
    verify,
  );
  const testing = implementationView(
    context,
    { target: { obligationId: quotedHttp!.obligationId }, audience: 'testing' },
    verify,
  );
  const full = implementationView(context, { target: quoted }, verify);
  if (
    frontend.status !== 'available' ||
    frontend.audience !== 'frontend' ||
    backend.status !== 'available' ||
    backend.audience !== 'backend' ||
    testing.status !== 'available' ||
    testing.audience !== 'testing' ||
    full.status !== 'available' ||
    full.audience !== 'full'
  )
    throw new Error('Expected all four available views');

  expect(frontend.tasks).toEqual([
    expect.objectContaining({
      taskId: tasks[0]!.taskId,
      responsibility: 'client',
      occurrences: [direct],
      scenarioPrerequisites: [],
      completionCriteria: [directClient.clientObligationId],
      obligationRefs: [
        { kind: 'client', clientObligationId: directClient.clientObligationId },
      ],
      sources: [storySource],
    }),
  ]);
  expect(frontend.interactions).toEqual([
    expect.objectContaining({
      occurrences: [direct],
      prerequisites: [],
      outcomes: [expect.objectContaining({ kind: 'accepted' })],
      failures: [],
      observations: [
        expect.objectContaining({ expected: 4500, sources: [storySource] }),
      ],
    }),
  ]);
  expect(frontend.data.scenes.map(({ occurrence }) => occurrence)).toEqual([
    direct,
  ]);
  expect(frontend.clientObligations).toEqual([directClient]);
  expect(frontend.gaps).toEqual([]);
  expect(backend.data).toMatchObject({
    cases: [quotedCase],
    rules: [rule],
    obligations: [quotedHttp],
  });
  expect(backend.tasks).toEqual([
    expect.objectContaining({
      responsibility: 'service',
      occurrences: [quoted],
      scenarioPrerequisites: [{ occurrence: quoted, requires: [quote, check] }],
    }),
  ]);
  expect(testing.tasks.map(({ responsibility }) => responsibility)).toEqual([
    'verification',
  ]);
  expect(testing.data.obligations).toEqual([quotedHttp]);
  expect(testing.data.scenes).toMatchObject([
    { occurrence: quoted, prerequisites: ['quote', 'lookup'] },
  ]);
  expect(testing.clientObligations).toEqual([quotedClient]);
  expect(testing.interactions[0]).toMatchObject({
    outcomes: [expect.objectContaining({ kind: 'pending' })],
    failures: interaction.failures,
    observations: [{ expected: 15000 }],
  });
  expect(testing.gaps).toEqual([{ ...quotedGap, source: 'client-acceptance' }]);
  expect(testing.selection).toMatchObject({
    ...quoted,
    obligationId: quotedHttp!.obligationId,
    obligationIds: [quotedHttp!.obligationId],
  });
  expect(backend).toMatchObject({
    selection: full.selection,
    source: full.source,
    verificationDigest: 'verification',
  });
  expect(full.tasks.map(({ responsibility }) => responsibility)).toEqual([
    'client',
    'service',
    'verification',
  ]);
  expect(full.card).toBe(card);
  expect(full.card.data.interactions[0]?.occurrences).toEqual([direct, quoted]);
  expect(verify.mock.calls).toEqual([[card], [card], [card], [card]]);
});

it('covers both entrances for an operation and returns only the independent read task for a GET', () => {
  const sign = implementationView(
    context,
    { target: { method: 'POST', path: '/orders' }, audience: 'testing' },
    () => 'verification',
  );
  expect(sign).toMatchObject({
    selection: { operationId: 'signOrder' },
    interactions: [interaction],
    clientObligations: [directClient, quotedClient],
    data: {
      cases: [directCase, quotedCase, conflictCase],
      derivedPrefixes: [expect.objectContaining(prefix)],
    },
  });
  const read = implementationView(
    context,
    { target: { operationId: 'readOrder' }, audience: 'backend' },
    () => 'verification',
  );
  expect(read).toMatchObject({
    tasks: [readTask],
    interactions: [],
    clientObligations: [],
    gaps: [],
    data: {
      operations: [readOperation],
      obligations: [],
      cases: [],
      rules: [],
    },
  });
  const whole = implementationView(
    context,
    { target: { sliceKey } },
    () => 'verification',
  );
  expect(whole).toMatchObject({
    card,
    tasks: [...tasks, readTask],
    interactions: [interaction],
    clientObligations: [directClient, quotedClient],
    gaps: [
      { ...blockedGap, source: 'implementation' },
      { ...quotedGap, source: 'client-acceptance' },
    ],
  });
});

it('retains exact derived-prefix obligations and uncompiled step details', () => {
  const verify = vi.fn(() => 'verification');
  const replay = implementationView(
    context,
    { target: prefix, audience: 'testing' },
    verify,
  );
  const prefixId = acceptanceObligationId(prefix.flowId, prefix.occurrenceId, {
    kind: 'status',
  });
  expect(replay).toMatchObject({
    selection: { ...prefix, obligationIds: [prefixId] },
    interactions: [],
    clientObligations: [],
    gaps: [],
    data: {
      cases: [],
      derivedPrefixes: [
        { ...prefix, obligations: [{ obligationId: prefixId }] },
      ],
      obligations: [{ ...prefix, obligationId: prefixId }],
    },
  });
  expect(
    implementationView(
      context,
      { target: prefix, audience: 'backend' },
      verify,
    ),
  ).toMatchObject({
    tasks: [
      expect.objectContaining({
        responsibility: 'service',
        occurrences: [],
        scenarioPrerequisites: [],
      }),
    ],
    data: { obligations: [{ ...prefix, obligationId: prefixId }] },
  });
  expect(
    implementationView(
      context,
      { target: blocked, audience: 'testing' },
      verify,
    ),
  ).toMatchObject({
    status: 'uncompiled',
    selection: blocked,
    step: uncompiledStep,
    full: { target: blocked, audience: 'full' },
  });
  expect(verify.mock.calls).toEqual([[card], [card]]);
});
