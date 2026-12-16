import { executeOperator } from '@evidence/model-session';
import { createAcceptanceModel } from '../testing/acceptance.js';
import { buildDeliveryRoutes } from './routes.js';
import { bindStoryFlowsToRoutes } from './storyBinding.js';

it('binds inherited calls, and a breached request capture to their commands', () => {
  let model = createAcceptanceModel();
  const primary = model.stories[0]!;
  const [, requested, confirmed] = primary.steps;
  model = structuredClone(
    executeOperator(model, {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: primary.primaryContextRef,
        breachOutcomes: [
          {
            requestRef: requested!.workObjectRef,
            condition: '逾期',
            outcome: {
              kind: 'remedy_pair',
              remedyRequest: {
                key: 'penalty',
                name: 'Penalty Request',
                label: '违约金请求',
                deadlineMeaning: '按合同期限支付',
                responsibleRoleRef: requested!.actorRef,
              },
              remedyConfirmation: {
                key: 'paid',
                name: 'Payment Confirmation',
                label: '确认到账',
                responsibleRoleRef: confirmed!.actorRef,
              },
            },
          },
        ],
      },
    }).document,
  );
  model.rules.push({
    type: 'rule',
    id: 'rule.late-payment',
    kind: 'breach',
    contextRef: primary.primaryContextRef,
    label: '付款逾期',
    description: '付款已过截止时点。',
    resultType: 'bool',
    bindings: {},
    expression: 'true',
    trigger: { event: 'on_deadline', subjectRef: requested!.workObjectRef },
  });
  model.stories.unshift({
    ...primary,
    id: 'late',
    kind: 'breach_branch',
    forkedFrom: { storyId: primary.id, stepId: requested!.id },
    steps: [
      {
        ...requested!,
        asOf: '2026-04-02T09:00:00Z',
        values: { expired_at: '2026-04-02T10:00:00Z' },
        workObjectRef: model.entities.find(({ key }) => key === 'penalty')!.id,
        basedOn: [],
        pathParameters: {
          paymentRequestId: {
            stepRef: 'payment#requested',
            jsonpath: '$.id',
          },
        },
      },
    ],
  });
  const routes = buildDeliveryRoutes(model);
  const [main, late] = bindStoryFlowsToRoutes(model, routes);
  expect(main!.steps.map((s) => s.route?.purpose)).toEqual([
    'sign',
    'request',
    'confirm',
  ]);
  expect(main).toMatchObject({
    rootStoryId: primary.id,
    depth: 0,
    crossContextFromParent: false,
  });
  expect(late).toMatchObject({
    rootStoryId: primary.id,
    depth: 1,
    crossContextFromParent: false,
    forkSequence: 2,
    steps: [
      {
        storyId: 'payment',
        stepId: 'signed',
        role: 'shared',
        origin: 'fork_prefix',
      },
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
  const crossContractDraft = {
    ...model,
    stories: model.stories.map((story) =>
      story.id === 'late'
        ? { ...story, primaryContextRef: 'arbitration' }
        : story,
    ),
  };
  expect(bindStoryFlowsToRoutes(crossContractDraft, routes)[1]).toMatchObject({
    storyId: 'late',
    rootStoryId: primary.id,
    depth: 1,
    crossContextFromParent: true,
  });
  const { document: renamed } = executeOperator(model, {
    operator: 'upsert_entities',
    input: {
      entities: [{ ref: requested!.workObjectRef, key: 'request.charge' }],
    },
  });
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
  const inquiry = model.entities.find(({ kind }) => kind === 'rfp');
  if (inquiry?.category !== 'evidence' || !inquiry.responsibleRoleRef)
    throw new Error('Missing inquiry');
  story.steps = [
    {
      ...signed,
      sequence: 1,
      id: 'inquiry',
      workObjectRef: inquiry.id,
      actorRef: inquiry.responsibleRoleRef,
    },
    {
      ...signed,
      sequence: 2,
      id: 'offer',
      basedOn: ['inquiry'],
      workObjectRef: '0d26abae-2c9c-5122-a989-fc0c6f98f345',
      actorRef: '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
    },
    {
      ...signed,
      sequence: 3,
      basedOn: ['offer'],
      actorRef: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
    },
    { ...signed, sequence: 4, id: 'direct' },
  ];
  expect(
    bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model))[0]!
      .steps.slice(1)
      .map(({ route }) => route?.id),
  ).toEqual([
    'route.propose.0d26abae-2c9c-5122-a989-fc0c6f98f345',
    'route.sign-from-0d26abae-2c9c-5122-a989-fc0c6f98f345.99473381-f84a-57cd-a9e8-8d41c8866698',
    'route.sign.99473381-f84a-57cd-a9e8-8d41c8866698',
  ]);

  const offer = story.steps[1]!;
  const unplayed = {
    ...model,
    relationships: model.relationships.filter(
      ({ kind, targetRef }) =>
        kind !== 'plays_role' || targetRef !== offer.actorRef,
    ),
  };
  expect(
    bindStoryFlowsToRoutes(unplayed, buildDeliveryRoutes(unplayed))[0]!
      .steps[1],
  ).toMatchObject({
    route: null,
    bindingError:
      "role 'role.quoter' (报价方) has no playing Party for route.propose.0d26abae-2c9c-5122-a989-fc0c6f98f345; bind a domain party via playedBy / plays_role",
  });

  offer.actorRef = '49cf3b57-b5d5-5982-a5a6-dda759fc3da4';
  story.steps[2]!.actorRef = signed.actorRef;
  expect(
    bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model))[0]!.steps.slice(
      1,
    ),
  ).toMatchObject([
    {
      route: null,
      bindingError:
        "role 'role.seller' (卖方) cannot call route.propose.0d26abae-2c9c-5122-a989-fc0c6f98f345; allowed callers: [role.quoter]",
    },
    {
      route: null,
      bindingError:
        "role 'role.buyer' (买方) cannot call route.sign-from-0d26abae-2c9c-5122-a989-fc0c6f98f345.99473381-f84a-57cd-a9e8-8d41c8866698; allowed callers: [role.inquirer]",
    },
    { route: { id: 'route.sign.99473381-f84a-57cd-a9e8-8d41c8866698' } },
  ]);
});

it('diagnoses a standalone supporting receipt in an unvalidated draft', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const confirmation = story.steps.at(-1)!;
  const original = model.entities.find(
    ({ id }) => id === confirmation.workObjectRef,
  )!;
  if (original.category !== 'evidence') throw new Error('Expected evidence');
  const ref = '0151f678-7d58-54de-aa51-4765f84d66f8';
  model.entities.push({
    ...original,
    id: ref,
    key: 'evidence.receipt-copy',
    kind: 'other_evidence',
    label: '回执留存',
  });
  confirmation.workObjectRef = ref;
  expect(
    bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model))[0]!.steps.at(-1),
  ).toMatchObject({
    workObjectRef: ref,
    route: null,
    bindingError: expect.stringMatching(
      /other_evidence.*escalation hand-off.*fulfillment_confirmation.*without a story step/,
    ),
  });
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
    [null, 'requires exactly one modeled command route'],
    [null, 'requires exactly one modeled command route'],
    [
      null,
      "role 'role.seller' (卖方) cannot call route.confirm.462c8452-5d3d-53b2-a9a6-e4450c3c83f1; allowed callers: [role.buyer]",
    ],
  ]);
  expect(draft!.steps[0]).toMatchObject({
    ref: '0151f678-7d58-54de-aa51-4765f84d66f8#signed',
    route: null,
    bindingError: "unknown story 'absent'",
  });
});
