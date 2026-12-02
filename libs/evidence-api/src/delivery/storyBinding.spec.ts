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
              id: 'penalty',
              name: 'Penalty Request',
              label: '违约金请求',
              responsibleRoleRef: requested!.actorRef,
            },
            confirmation: {
              id: 'paid',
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
          workObjectRef: 'penalty',
          basedOn: [],
          pathParameters: {
            paymentId: { stepRef: 'payment#requested', jsonpath: '$.id' },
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
          breachBranch: { breachedRequestRef: 'request.payment' },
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
      workObjectRef: 'proposal.quotation',
      actorRef: 'role.quoter',
    },
    { ...signed, sequence: 2, basedOn: ['offer'] },
    { ...signed, sequence: 3, id: 'direct' },
  ];
  expect(
    bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model))[0]!.steps.map(
      ({ route }) => route?.id,
    ),
  ).toEqual([
    'route.propose.proposal.quotation',
    'route.sign-from-proposal.quotation.contract.agreement',
    'route.sign.contract.agreement',
  ]);

  story.steps[0]!.actorRef = 'role.seller';
  story.steps[1]!.actorRef = 'role.inquirer';
  expect(
    bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model))[0]!.steps,
  ).toMatchObject([
    {
      route: null,
      bindingError:
        "role 'role.seller' cannot call route.propose.proposal.quotation",
    },
    {
      route: null,
      bindingError:
        "role 'role.inquirer' cannot call route.sign-from-proposal.quotation.contract.agreement",
    },
    { route: { id: 'route.sign.contract.agreement' } },
  ]);
});

it('keeps gaps for missing routes, ambiguous commands, unauthorized callers and broken draft lineage', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  story.steps[2]!.actorRef = 'role.seller';
  const routes = buildDeliveryRoutes(model).filter(
    (route) => route.purpose !== 'request',
  );
  const sign = routes.find(
    (route) => route.id === 'route.sign.contract.agreement',
  )!;
  routes.push({ ...sign, id: 'ambiguous' });
  model.stories.push({
    ...story,
    id: 'draft',
    forkedFrom: { storyId: 'absent', stepId: 'signed' },
  });
  const [main, draft] = bindStoryFlowsToRoutes(model, routes);
  expect(main!.steps.map((s) => [s.route, s.bindingError])).toEqual([
    [null, 'requires exactly one modeled POST route'],
    [null, 'requires exactly one modeled POST route'],
    [null, "role 'role.seller' cannot call route.confirm.confirmation.payment"],
  ]);
  expect(draft!.steps[0]).toMatchObject({
    ref: 'draft#signed',
    route: null,
    bindingError: "unknown story 'absent'",
  });
});
