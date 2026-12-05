import { executeOperator } from '@evidence-poc/evidence-model-core';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildDeliveryRoutes } from './routes.js';
import { bindStoryFlowsToRoutes } from './storyBinding.js';

it('binds inherited calls, a breached request capture and a repeated rejection to their commands', () => {
  let model = createAcceptanceModel();
  const primary = model.stories[0]!;
  const [signed, requested, confirmed] = primary.steps;
  model = structuredClone(
    executeOperator(
      model,
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: requested!.workObjectRef,
          condition: '逾期',
          outcome: {
            kind: 'compensation_pair',
            request: {
              key: 'penalty',
              name: 'Penalty Request',
              label: '违约金请求',
              responsibleRoleRef: requested!.actorRef,
            },
            confirmation: {
              key: 'paid',
              name: 'Payment Confirmation',
              label: '确认到账',
              responsibleRoleRef: confirmed!.actorRef,
            },
          },
        },
      },
      { source: 'ui' },
    ).document,
  );
  model.stories.unshift(
    {
      ...primary,
      id: 'late',
      kind: 'breach_branch',
      forkedFrom: { storyId: primary.id, stepId: requested!.id },
      steps: [
        {
          ...requested!,
          values: {},
          workObjectRef: model.entities.find(({ key }) => key === 'penalty')!
            .id,
          basedOn: [],
          pathParameters: {
            paymentRequestId: {
              stepRef: 'payment#requested',
              jsonpath: '$.id',
            },
          },
        },
      ],
    },
    {
      ...primary,
      id: 'rejected',
      kind: 'negative',
      forkedFrom: { storyId: primary.id, stepId: signed!.id },
      steps: [{ ...signed!, expectedStatus: 409 }],
    },
  );
  const routes = buildDeliveryRoutes(model);
  const [main, late, rejected] = bindStoryFlowsToRoutes(model, routes);
  expect(main!.steps.map((s) => s.route?.purpose)).toEqual([
    'sign',
    'request',
    'confirm',
  ]);
  expect(late).toMatchObject({
    forkSequence: 2,
    steps: [
      { storyId: 'payment', stepId: 'signed', role: 'shared', inherited: true },
      { ref: 'payment#requested', role: 'shared', expectedStatus: 201 },
      {
        ref: 'late#requested',
        role: 'breach',
        route: {
          purpose: 'compensate',
          breachBranch: {
            breachedRequestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
          },
        },
      },
    ],
  });
  expect(rejected!.steps[1]).toMatchObject({
    ref: 'rejected#signed',
    role: 'negative',
    expectedStatus: 409,
    route: { id: main!.steps[0]!.route!.id },
  });
  const { document: renamed } = executeOperator(
    model,
    {
      operator: 'rename_entity',
      input: { entityId: requested!.workObjectRef, key: 'request.charge' },
    },
    { source: 'ui' },
  );
  const lateCall = bindStoryFlowsToRoutes(renamed, buildDeliveryRoutes(renamed))
    .find(({ storyId }) => storyId === 'late')!
    .steps.at(-1)!;
  expect(lateCall).toMatchObject({
    route: {
      id: late!.steps.at(-1)!.route!.id,
      path: expect.stringContaining('/charges/{chargeId}/compensations/'),
    },
    source: {
      pathParameters: {
        chargeId: { stepRef: 'payment#requested', jsonpath: '$.id' },
      },
    },
  });
  expect(lateCall.source.pathParameters).not.toHaveProperty('paymentRequestId');
});

it('selects the proposal from the signing dependency and binds each call to its local roles', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const signed = story.steps[0]!;
  story.steps = [
    {
      ...signed,
      sequence: 1,
      id: 'offer',
      workObjectRef: '0d26abae-2c9c-5122-a989-fc0c6f98f345',
      actorRef: '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
    },
    { ...signed, sequence: 2, basedOn: ['offer'] },
    { ...signed, sequence: 3, id: 'direct' },
  ];
  expect(
    bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model))[0]!.steps.map(
      ({ route }) => route?.id,
    ),
  ).toEqual([
    'route.propose.0d26abae-2c9c-5122-a989-fc0c6f98f345',
    'route.sign-from-0d26abae-2c9c-5122-a989-fc0c6f98f345.99473381-f84a-57cd-a9e8-8d41c8866698',
    'route.sign.99473381-f84a-57cd-a9e8-8d41c8866698',
  ]);

  story.steps[0]!.actorRef = '49cf3b57-b5d5-5982-a5a6-dda759fc3da4';
  story.steps[1]!.actorRef = '2a8d52bd-3a76-5cfc-add2-03ddf66ada86';
  expect(
    bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model))[0]!.steps,
  ).toMatchObject([
    {
      route: null,
      bindingError:
        "role '49cf3b57-b5d5-5982-a5a6-dda759fc3da4' cannot call route.propose.0d26abae-2c9c-5122-a989-fc0c6f98f345",
    },
    {
      route: null,
      bindingError:
        "role '2a8d52bd-3a76-5cfc-add2-03ddf66ada86' cannot call route.sign-from-0d26abae-2c9c-5122-a989-fc0c6f98f345.99473381-f84a-57cd-a9e8-8d41c8866698",
    },
    { route: { id: 'route.sign.99473381-f84a-57cd-a9e8-8d41c8866698' } },
  ]);
});

it('keeps gaps for missing routes, ambiguous commands, unauthorized callers and broken draft lineage', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  story.steps[2]!.actorRef = '49cf3b57-b5d5-5982-a5a6-dda759fc3da4';
  const routes = buildDeliveryRoutes(model).filter(
    (route) => route.purpose !== 'request',
  );
  const sign = routes.find(
    (route) => route.id === 'route.sign.99473381-f84a-57cd-a9e8-8d41c8866698',
  )!;
  routes.push({ ...sign, id: 'ambiguous' });
  model.stories.push({
    ...story,
    id: '0151f678-7d58-54de-aa51-4765f84d66f8',
    forkedFrom: { storyId: 'absent', stepId: 'signed' },
  });
  const [main, draft] = bindStoryFlowsToRoutes(model, routes);
  expect(main!.steps.map((s) => [s.route, s.bindingError])).toEqual([
    [null, 'requires exactly one modeled POST route'],
    [null, 'requires exactly one modeled POST route'],
    [
      null,
      "role '49cf3b57-b5d5-5982-a5a6-dda759fc3da4' cannot call route.confirm.462c8452-5d3d-53b2-a9a6-e4450c3c83f1",
    ],
  ]);
  expect(draft!.steps[0]).toMatchObject({
    ref: '0151f678-7d58-54de-aa51-4765f84d66f8#signed',
    route: null,
    bindingError: "unknown story 'absent'",
  });
});
