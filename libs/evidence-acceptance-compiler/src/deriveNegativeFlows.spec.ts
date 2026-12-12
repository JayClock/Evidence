import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence/api/testing';
import { buildDelivery } from '@evidence/api';
import { readModelDirectory } from '@evidence/model-io';
import { workspaceConfigSchema } from '@evidence/schema';
import { projectAcceptanceTests } from './projectSuite.js';
import { deriveNegativeFlows } from './deriveNegativeFlows.js';

it('derives each structural rejection with a causal prefix, stable identity and origin', async () => {
  const { document } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../examples/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );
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
  expect(realClock.skippedDerivations).toContainEqual(
    expect.objectContaining({
      rule: 'state.deadline_expired',
      reason: expect.stringContaining('clockHeader'),
    }),
  );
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

it('compiles a case for each declared capability error, including 502 and 503', async () => {
  const { document } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../examples/video-vip-membership/.evidence/model',
        import.meta.url,
      ),
    ),
  );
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
  const flows = projectAcceptanceTests(document).flows.filter(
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
  ).toEqual(['quantity']);
  expect(missing[0]!.steps.at(-1)!.inputs).toHaveProperty('unit_price');

  const forbidden = flows.find(
    ({ derivation }) =>
      derivation?.rule === 'input.forbidden_field' &&
      derivation.sourceStepRef === 'payment#confirmed',
  );
  expect(forbidden?.derivation?.distinguishingKey).toBe('total_amount');
});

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
