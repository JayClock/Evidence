import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { createAcceptanceModel } from '@evidence-poc/evidence-api/testing';
import { buildDelivery } from '@evidence-poc/evidence-api';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';
import { projectAcceptanceTests } from './projectSuite.js';
import { deriveNegativeFlows } from './deriveNegativeFlows.js';
import { fingerprintFlow, selectAcceptanceFlows } from '../suite/selection.js';
import { renderAcceptanceSuite } from '../renderers/suiteRenderer.js';
import { parseSuite, suiteManifest } from '../suite/schema.js';

it('derives each structural rejection with a causal prefix, stable identity and origin', async () => {
  const { document } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../../examples/column-subscription/.evidence/model',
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
  const flows = selectAcceptanceFlows(projection, {
    tiers: ['derived_negative'],
  }).flows;
  expect(new Set(flows.map((flow) => flow.derivation?.rule))).toEqual(
    new Set([
      'auth.forbidden_role',
      'input.missing_required',
      'input.forbidden_field',
      'state.duplicate_singleton',
      'state.breach_not_open',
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
      parent.steps.slice(0, flow.steps.length - 1).map(({ ref }) => ref),
    );
    expect(final.navigation).toEqual({ kind: 'entry', path: final.route.path });
    expect(final.captures).toEqual({});
    expect(final.status).toBeGreaterThanOrEqual(400);
    expect(final.assertions['$.code']).toBeDefined();
    expect(fingerprintFlow({ ...flow, origin: 'authored' })).not.toBe(
      fingerprintFlow(flow),
    );
    if (meta.rule === 'state.duplicate_singleton') {
      const prior = flow.steps.at(-2)!;
      expect(final.inputs).toEqual(prior.inputs);
      expect(final.asOf).toBe(prior.asOf);
      expect(final.dependencies).toEqual(prior.dependencies);
    }
  }
  const files = renderAcceptanceSuite(projection);
  expect(parseSuite(files[suiteManifest]!).flows).toHaveLength(
    projection.flows.length,
  );
  expect(() =>
    parseSuite(files[suiteManifest]!.replace('"version": 15', '"version": 14')),
  ).toThrow();
  expect(files['30-derived-neg/folder.bru']).toBeDefined();
  expect(
    files[`30-derived-neg/${encodeURIComponent(flows[0]!.id)}/folder.bru`],
  ).toBeDefined();
}, 15_000);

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

it.each([{}, { quantity: 10 }])(
  'lets authored missing-field rejections cover the entire rule (%j)',
  (inputs) => {
    const model = createAcceptanceModel();
    const original = model.stories[0]!;
    const request = original.steps[1]!;
    model.stories.push({
      ...original,
      id: 'missing-quantity',
      kind: 'negative',
      steps: [
        original.steps[0]!,
        {
          ...request,
          values: {},
          inputs,
          expectedStatus: 422,
          expect: { '$.code': 'input.invalid' },
        },
      ],
    });
    const flows = projectAcceptanceTests(model).flows.filter(
      ({ origin }) => origin === 'derived',
    );
    const missing = flows.filter(
      ({ derivation }) =>
        derivation?.rule === 'input.missing_required' &&
        derivation.sourceStepRef === 'payment#requested',
    );
    expect(missing).toEqual([]);
  },
);

it('lets an authored server-field rejection replace the derived-field example', () => {
  const model = createAcceptanceModel();
  const original = model.stories[0]!;
  const confirmation = original.steps[2]!;
  model.stories.push({
    ...original,
    id: 'forbidden-confirmation-id',
    kind: 'negative',
    steps: [
      ...original.steps.slice(0, 2),
      {
        ...confirmation,
        values: {},
        inputs: { id: 'forged' },
        expectedStatus: 422,
        expect: { '$.code': 'input.forbiddenField' },
      },
    ],
  });
  const flows = projectAcceptanceTests(model).flows;
  expect(flows.some(({ id }) => id === 'forbidden-confirmation-id')).toBe(true);
  expect(
    flows.some(
      ({ derivation }) =>
        derivation?.rule === 'input.forbidden_field' &&
        derivation.sourceStepRef === 'payment#confirmed',
    ),
  ).toBe(false);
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

it('honors an explicitly authored role rejection before deriving the same role', () => {
  const model = createAcceptanceModel();
  const primary = projectAcceptanceTests(model);
  const forbidden = primary.flows.find(
    ({ derivation }) =>
      derivation?.rule === 'auth.forbidden_role' &&
      derivation.sourceStepRef === 'payment#requested',
  )!;
  const role = forbidden.steps.at(-1)!.actingRoleRef;
  const original = model.stories[0]!;
  const request = original.steps[1]!;
  model.stories.push({
    ...original,
    id: 'forbidden-request',
    kind: 'negative',
    steps: [
      original.steps[0]!,
      {
        ...request,
        actorRef: role,
        values: {},
        expectedStatus: 403,
        inputs: forbidden.steps.at(-1)!.inputs,
        expect: { '$.code': 'role.forbidden' },
      },
    ],
  });
  const projected = projectAcceptanceTests(model);
  expect(
    projected.flows.find(({ id }) => id === 'forbidden-request')?.steps.at(-1)
      ?.status,
  ).toBe(403);
  expect(projected.flows.some(({ id }) => id === forbidden.id)).toBe(false);
});
