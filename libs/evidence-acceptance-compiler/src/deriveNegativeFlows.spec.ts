import { fileURLToPath } from 'node:url';
import { assert, expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence/api/testing';
import { buildDelivery } from '@evidence/api';
import { readModelDirectory } from '@evidence/model-io';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { projectAcceptanceTests } from './projectSuite.js';
import {
  buildAcceptancePlan,
  validateAcceptancePlan,
} from './acceptancePlan.js';
import { deriveNegativeFlows } from './deriveNegativeFlows.js';
import { deriveHttpFlows } from './deriveHttpFlows.js';
import type { SkippedDerivation } from './types.js';

it('derives each structural rejection with a causal prefix, stable identity and origin', async () => {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../evidence-model-core/tests/fixtures/regression/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  const { routes, openapi } = buildDelivery(document);
  const projection = projectAcceptanceTests(
    document,
    routes,
    undefined,
    openapi,
  );
  const before = structuredClone(document);
  expect(projectAcceptanceTests(document, routes, undefined, openapi)).toEqual(
    projection,
  );
  expect(document).toEqual(before);
  expect(
    projection.flows
      .find(({ derivation }) => derivation?.rule === 'auth.unauthenticated')
      ?.steps.at(-1)?.assertions,
  ).toMatchObject({
    '$.status': 401,
    '$.code': 'auth.unauthenticated',
    '$.type': 'https://evidence.local/problems/auth.unauthenticated',
  });
  const { delivery, acceptance } = workspaceConfigSchema.parse({
    acceptance: { clockHeader: null },
  });
  const realClock = projectAcceptanceTests(
    document,
    routes,
    undefined,
    openapi,
    { execution: { auth: delivery.auth, acceptance } },
  );
  expect(
    realClock.flows.some(
      ({ derivation }) => derivation?.rule === 'state.deadline_expired',
    ),
  ).toBe(false);
  const deadlineSkips = (realClock.skippedDerivations ?? []).filter(
    ({ rule }) => rule === 'state.deadline_expired',
  );
  expect(deadlineSkips.length).toBeGreaterThan(0);
  const skippedSources = deadlineSkips.map(
    ({ sourceFlowId, sourceStepRef, reason }) => {
      const source = realClock.flows.find(({ id }) => id === sourceFlowId);
      expect(source?.origin).toBe('authored');
      const step = source?.steps.find(({ ref }) => ref === sourceStepRef);
      expect(step).toBeDefined();
      expect(reason).toBe('Test clock disabled by acceptance.clockHeader');
      return JSON.stringify([sourceFlowId, sourceStepRef]);
    },
  );
  expect(new Set(skippedSources).size).toBe(deadlineSkips.length);
  const paidRef = 'subscribe-core#paid-1';
  const paidRoutes = [
    'journey-subscribe-prepaid',
    'journey-subscribe-third-party',
  ].map((sourceFlowId) => {
    expect(deadlineSkips).toContainEqual(
      expect.objectContaining({ sourceFlowId, sourceStepRef: paidRef }),
    );
    return realClock.flows
      .find(({ id }) => id === sourceFlowId)
      ?.steps.find(({ ref }) => ref === paidRef)?.route.id;
  });
  expect(paidRoutes[0]).toBeDefined();
  expect(paidRoutes[0]).toBe(paidRoutes[1]);
  expect(
    projection.flows.filter(
      ({ derivation, steps }) =>
        derivation?.rule === 'state.deadline_expired' &&
        steps.at(-1)?.route.id === paidRoutes[0],
    ),
  ).toHaveLength(1);
  const counterexamplesOnly = projectAcceptanceTests(
    document,
    routes,
    undefined,
    openapi,
    {
      includeDerivedNegative: false,
      execution: { auth: delivery.auth, acceptance },
    },
  );
  expect(counterexamplesOnly.flows).toContainEqual(
    expect.objectContaining({
      origin: 'rule_counterexample',
      counterexample: expect.objectContaining({
        sourceFlowId: 'journey-subscribe-prepaid',
      }),
    }),
  );
  expect(counterexamplesOnly.skippedDerivations).toBeUndefined();
  const flows = projection.flows.filter(
    ({ tier, derivation, steps }) =>
      steps.at(-1)?.stepKind !== 'domain_write' &&
      tier === 'derived_negative' &&
      ![
        'auth.unauthenticated',
        'resource.missing',
        'method.notAllowed',
        'cache.conditional_get',
      ].includes(derivation?.rule ?? ''),
  );
  expect(new Set(flows.map((flow) => flow.derivation?.rule))).toEqual(
    new Set([
      'auth.forbidden_role',
      'input.missing_required',
      'input.forbidden_field',
      'state.duplicate_singleton',
      'state.breach_not_open',
      'state.deadline_expired',
    ]),
  );
  expect(new Set(flows.map(({ id }) => id)).size).toBe(flows.length);
  for (const flow of flows) {
    const meta = flow.derivation!;
    const parent = projection.flows.find(({ id }) => id === meta.sourceFlowId)!;
    const final = flow.steps.at(-1)!;
    expect(flow).toMatchObject({
      parentFlowId: parent.id,
      storyKind: parent.storyKind,
    });
    expect(flow.tags).toEqual(parent.tags);
    expect(flow.id).toContain(`${parent.id}__neg__`);
    expect(flow.domainSeeds.map(({ ref }) => ref)).toEqual(
      parent.domainSeeds.map(({ ref }) => ref),
    );
    expect(flow.steps.slice(0, -1).map(({ ref }) => ref)).toEqual(
      parent.steps
        .filter(
          (step) =>
            step.route.id !== 'api.root' &&
            step.stepKind !== 'domain_write' &&
            step.stepKind !== 'aggregate_read',
        )
        .slice(0, flow.steps.length - 1)
        .map(({ ref }) => ref),
    );
    expect(final.navigation).toEqual({ kind: 'entry', path: final.route.path });
    expect(final.captures).toEqual({});
    expect(final.status).toBeGreaterThanOrEqual(400);
    expect(final.assertions['$.code']).toBeDefined();
    expect(final.assertions['$.status']).toBe(final.status);
    expect(final.assertions['$.type']).toBe(
      `https://evidence.local/problems/${final.assertions['$.code']}`,
    );
    if (meta.rule.startsWith('input.'))
      expect(final.assertions).toMatchObject({
        '$.errors[0].pointer': `/${meta.distinguishingKey}`,
        '$.errors[0].code': final.assertions['$.code'],
      });
    if (meta.rule === 'state.duplicate_singleton') {
      const prior = flow.steps.at(-2)!;
      expect(final.inputs).toEqual(prior.inputs);
      expect(final.asOf).toBe(prior.asOf);
      expect(final.dependencies).toEqual(prior.dependencies);
    }
  }
}, 15_000);

it('records one deadline skip when a confirmation has two open causal requests', () => {
  const model = createAcceptanceModel();
  const { routes } = buildDelivery(model);
  const { flows } = projectAcceptanceTests(model, routes, 'payment');
  const flow = flows.find(({ id }) => id === 'payment');
  assert(flow);
  const request = flow.steps.find(({ ref }) => ref === 'payment#requested');
  const index = flow.steps.findIndex(({ ref }) => ref === 'payment#confirmed');
  const confirmation = flow.steps[index];
  assert(request && confirmation);
  const secondRequest = {
    ...request,
    ref: 'payment#requested-again',
    generatedId: 'request-002',
  };
  const skipped: SkippedDerivation[] = [];
  deriveNegativeFlows(
    model,
    [
      {
        ...flow,
        steps: [
          ...flow.steps.slice(0, index),
          secondRequest,
          {
            ...confirmation,
            dependencies: [...confirmation.dependencies, secondRequest.ref],
          },
        ],
      },
    ],
    routes,
    true,
    { clockHeader: null },
    skipped,
  );
  expect(skipped).toEqual([
    {
      rule: 'state.deadline_expired',
      sourceFlowId: flow.id,
      sourceStepRef: confirmation.ref,
      reason: 'Test clock disabled by acceptance.clockHeader',
    },
  ]);
});

it('compiles a case for each declared capability error, including 502 and 503', async () => {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../evidence-model-core/tests/fixtures/regression/video-vip-membership/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  const role = document.entities.find(
    ({ key }) => key === 'role.payment-channel',
  );
  if (role?.category !== 'role') throw new Error('Missing payment channel');
  const operation = role.capabilities!.find(
    ({ name }) => name === 'execute_auto_debit',
  )!;
  const timeout = operation.errors.find(
    ({ code }) => code === 'CHANNEL_TIMEOUT',
  )!;
  operation.errors.push({ ...timeout, code: 'BAD_GATEWAY', httpStatus: 502 });
  const plan = buildAcceptancePlan(document, projectAcceptanceTests(document));
  const flows = plan.data.flows.filter(
    ({ derivation }) =>
      derivation?.rule === 'capability.error' &&
      derivation.distinguishingKey.startsWith(`${role.key}.${operation.name}.`),
  );
  expect(flows.map(({ steps }) => steps.at(-1))).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        status: 502,
        assertions: expect.objectContaining({
          '$.capabilityRef.errorCode': 'BAD_GATEWAY',
        }),
      }),
      expect.objectContaining({
        status: 503,
        assertions: expect.objectContaining({
          '$.capabilityRef.errorCode': 'CHANNEL_TIMEOUT',
        }),
      }),
    ]),
  );
  expect(new Set(flows.map(({ id }) => id)).size).toBe(operation.errors.length);
  flows[0]!.derivation!.distinguishingKey = `${role.key}.${operation.name}.WRONG_ERROR`;
  expect(() => validateAcceptancePlan(plan)).toThrow(
    'ACCEPTANCE_PLAN_PROVENANCE',
  );
});

it('derives only one representative per route and rule across positive stories', () => {
  const model = createAcceptanceModel();
  const original = model.stories[0]!;
  model.stories.push({ ...original, id: 'second-payment' });
  const flows = projectAcceptanceTests(model).flows.filter(
    ({ origin }) => origin === 'derived',
  );
  const routeRules = flows.map((flow) =>
    [flow.steps.at(-1)!.route.id, flow.derivation!.rule].join(':'),
  );
  expect(new Set(routeRules).size).toBe(routeRules.length);

  const missing = flows.filter(
    ({ derivation }) =>
      derivation?.rule === 'input.missing_required' &&
      derivation.sourceStepRef === 'payment#requested',
  );
  expect(
    missing.map(({ derivation }) => derivation!.distinguishingKey),
  ).toEqual(['expired_at']);
  expect(missing[0]!.steps.at(-1)!.inputs).toHaveProperty('unit_price');

  const forbidden = flows.find(
    ({ derivation }) =>
      derivation?.rule === 'input.forbidden_field' &&
      derivation.sourceStepRef === 'payment#confirmed',
  );
  expect(forbidden?.derivation?.distinguishingKey).toBe('total_amount');
});

it.each(['sign', 'request', 'confirm'] as const)(
  'takes post-success defenses from a later story when the original %s write fails',
  (purpose) => {
    const model = createAcceptanceModel();
    model.stories.push({ ...model.stories[0]!, id: 'z-good' });
    const { routes } = buildDelivery(model);
    const { flows } = projectAcceptanceTests(
      model,
      routes,
      undefined,
      undefined,
      {
        includeDerivedNegative: false,
      },
    );
    const original = flows.find(({ id }) => id === 'payment')!;
    const later = flows.find(({ id }) => id === 'z-good')!;
    const first = original.steps.find(
      (step) => step.route.purpose === purpose,
    )!;
    const next = later.steps.find((step) => step.route.id === first.route.id)!;
    first.inputs = { ...first.inputs, id: 'forbidden' };
    const derived = deriveNegativeFlows(model, [original, later], routes);
    expect(
      derived.find(
        ({ derivation, steps }) =>
          derivation?.rule === 'auth.forbidden_role' &&
          steps.at(-1)?.route.id === first.route.id,
      )?.derivation?.sourceStepRef,
    ).toBe(next.ref);
    expect(
      derived.some(
        ({ derivation }) =>
          derivation?.sourceStepRef === first.ref &&
          derivation.rule === 'input.forbidden_field',
      ),
    ).toBe(false);
  },
);

it('does not emit a duplicate rejection when the modeled runtime allows another request', () => {
  const model = createAcceptanceModel();
  const { routes } = buildDelivery(model);
  const authored = projectAcceptanceTests(model, routes, undefined, undefined, {
    includeDerivedNegative: false,
  }).flows;
  const request = authored[0]!.steps.find(
    ({ route }) => route.purpose === 'request',
  )!;
  // An inconsistent candidate route cannot override the runtime's collection semantics.
  expect(request.route.shape).toBe('collection');
  request.route = {
    ...request.route,
    shape: 'singleton',
    responses: [
      ...request.route.responses,
      { status: 409, description: 'conflict' },
    ],
  };
  const derived = deriveNegativeFlows(model, authored, routes);
  expect(
    derived.some(
      ({ derivation }) =>
        derivation?.sourceStepRef === request.ref &&
        derivation.rule === 'state.duplicate_singleton',
    ),
  ).toBe(false);
  expect(
    projectAcceptanceTests(model, routes, 'payment').flows.map(
      ({ origin }) => origin,
    ),
  ).toEqual(['authored']);
  expect(
    projectAcceptanceTests(model, routes, 'payment', undefined, {
      includeDerivedNegative: true,
    }).flows.some(({ origin }) => origin === 'derived'),
  ).toBe(true);
});

it.each([0, 1, 4])(
  'uses the first distinct payload after %i equivalent examples',
  (repeats) => {
    const projection = projectAcceptanceTests(
      createAcceptanceModel(),
      undefined,
      undefined,
      undefined,
      { includeDerivedNegative: false },
    );
    const flow = projection.flows[0]!;
    const source = flow.steps[0]!;
    const route = { ...source.route, fields: [] };
    const active = {
      ...source,
      route: {
        ...route,
        idempotencyHeader: {
          name: 'Idempotency-Key',
          required: true,
          payloadMismatchStatus: 409 as const,
        },
      },
      inputs: { value: { first: 1, second: 2 } },
    };
    const equivalents = Array.from({ length: repeats }, () => ({
      ...source,
      route,
      inputs: { value: { second: 2, first: 1 } },
    }));
    const unrelated = {
      ...source,
      route: { ...route, id: 'route.unrelated' },
      inputs: { value: false },
    };
    for (const alternatives of [[], [3, 4], [4, 3]]) {
      const samples = alternatives.map((value) => ({
        ...source,
        route,
        inputs: { value },
      }));
      const skipped: SkippedDerivation[] = [];
      const cases = deriveHttpFlows(
        [
          { ...flow, steps: [active] },
          { ...flow, id: 'second-flow', steps: [active] },
          {
            ...flow,
            id: 'examples',
            steps: [unrelated, ...equivalents, ...samples],
          },
        ],
        [route],
        new Map(),
        projection.execution.acceptance,
        skipped,
      );
      const conflicts = cases.filter(
        ({ derivation }) => derivation?.rule === 'idempotency.conflict',
      );
      expect(
        conflicts.map(({ steps }) => steps.at(-1)?.idempotencyConflictInputs),
      ).toEqual(samples.length ? [samples[0]!.inputs] : []);
      for (const { steps } of conflicts) {
        expect(steps.at(-1)?.assertions).toEqual({
          '$.status': 409,
          '$.code': 'idempotency.conflict',
          '$.type': 'https://evidence.local/problems/idempotency.conflict',
        });
      }
      expect(
        cases.filter(
          ({ derivation }) => derivation?.rule === 'idempotency.replay',
        ),
      ).toHaveLength(1);
      expect(skipped).toEqual(
        samples.length
          ? []
          : [flow.id, 'second-flow'].map((sourceFlowId) => ({
              rule: 'idempotency.conflict',
              sourceFlowId,
              sourceStepRef: active.ref,
              reason: 'No distinct caller payload available for this write',
            })),
      );
    }
  },
);
