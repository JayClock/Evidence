import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import {
  computeStepHash,
  resolveStoryTraces,
  resolveStoryFixtures,
  resolveStorySteps,
} from './storyResolver.js';

it('resolves prerequisite and fork visits with their source and keeps only one instance per alias', () => {
  const model = createProcurementModel();
  const primary = createPaymentStory();
  const dependency = {
    ...primary,
    id: 'external',
    steps: primary.steps.slice(0, 1),
  };
  model.stories.push(primary, dependency);
  model.stories.push({
    type: 'story',
    kind: 'breach_branch',
    id: 'late',
    title: '逾期',
    primaryContextRef: primary.primaryContextRef,
    prerequisites: [{ storyId: dependency.id, alias: 'approval' }],
    forkedFrom: { storyId: primary.id, stepId: 'request' },
    steps: [
      { ...primary.steps[2]!, basedOn: ['payment#request', 'approval#sign'] },
    ],
  });
  const flow = resolveStoryTraces(model).find(
    ({ flowId }) => flowId === 'late',
  )!;
  expect(flow.steps.map(({ ref, origin }) => [ref, origin])).toEqual([
    ['approval#sign', 'prerequisite'],
    ['payment#sign', 'fork_prefix'],
    ['payment#request', 'fork_prefix'],
    ['late#confirm', 'local'],
  ]);
});

it('binds identities and their echoes to the correct nested alias', () => {
  const model = createProcurementModel();
  const payment = createPaymentStory();
  payment.steps[0]!.values.id = 'original-agreement';
  payment.steps[1]!.values.agreement_id = 'original-agreement';
  const aggregate = {
    ...createPaymentStory(),
    id: 'aggregate',
    prerequisites: [
      { storyId: payment.id, alias: 'first' },
      { storyId: payment.id, alias: 'second' },
    ],
  };
  model.stories = [
    payment,
    aggregate,
    {
      ...createPaymentStory(),
      id: 'replay',
      prerequisites: [{ storyId: aggregate.id, alias: 'batch' }],
    },
  ];
  const steps = new Map(
    resolveStorySteps(model, 'replay').map(({ ref, values }) => [ref, values]),
  );
  const first = steps.get('batch/first#sign')!.id;
  const second = steps.get('batch/second#sign')!.id;
  expect(first).not.toBe(second);
  expect(steps.get('batch/first#request')!.agreement_id).toBe(first);
  expect(steps.get('batch/second#request')!.agreement_id).toBe(second);
});

it('pins the fingerprints of evidence steps', () => {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());
  const [flow] = resolveStoryTraces(model);
  expect(flow.steps.map(({ stepHash }) => stepHash)).toEqual([
    'sha256:63098248a968c79b3258a0752723f29c2835556b0655ca5b230e4554a736c6c7',
    'sha256:2be6e78afe60f515b77a227722a0b4ea9a4ae81faee7bbdb2e349a83a64ad382',
    'sha256:389e58011b2b66946243fd3ffa2cdf4ad28052ffefc8a64b36f24a8e498f0330',
  ]);
});

it('includes inherited fixtures in the trace and its digest while numbering only evidence steps', () => {
  const model = createProcurementModel();
  const workObjectRef = '42987ca3-9222-558d-a18b-3ba1f14b7967';
  model.entities.push({
    type: 'entity',
    id: workObjectRef,
    key: 'thing.catalogue-entry',
    name: 'Catalogue Entry',
    label: '目录条目',
    category: 'participant',
    kind: 'thing',

    contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
  });
  const story = createPaymentStory();
  const fixture = {
    id: 'register',
    workObjectRef,
    values: {},
  };
  model.stories.push({ ...story, fixtures: [fixture] });
  model.stories.push({
    type: 'story',
    kind: 'breach_branch',
    id: 'branch',
    title: '分支',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    forkedFrom: { storyId: story.id, stepId: 'sign' },
    fixtures: [
      { ...fixture, id: 'variant', dependsOn: ['payment#register'] },
      {
        ...fixture,
        id: 'detail',
        pathParameters: { variantId: { stepRef: 'variant', jsonpath: '$.id' } },
      },
    ],
    steps: [{ ...story.steps[1], basedOn: ['payment#sign', 'detail'] }],
  });
  expect(resolveStoryFixtures(model, 'branch')).toMatchObject([
    { ref: 'payment#register', origin: 'fork_prefix', dependsOn: [] },
    {
      ref: 'branch#variant',
      origin: 'local',
      dependsOn: ['payment#register'],
    },
    {
      ref: 'branch#detail',
      origin: 'local',
      pathParameters: { variantId: { stepRef: 'branch#variant' } },
    },
  ]);
  const [trace] = resolveStoryTraces(model);
  expect(trace.fixtures).toMatchObject([
    {
      storyId: 'payment',
      fixtureId: 'register',
      ref: 'payment#register',
      origin: 'fork_prefix',
      entityId: workObjectRef,
      entityLabel: '目录条目',
      dependsOn: [],
      values: {},
    },
    {
      ref: 'branch#variant',
      origin: 'local',
      dependsOn: ['payment#register'],
    },
    { ref: 'branch#detail', origin: 'local' },
  ]);
  expect(trace.steps[1].basedOn).toContain(trace.fixtures[2].ref);
  expect(trace.steps.map(({ stepId, sequence }) => [stepId, sequence])).toEqual(
    [
      ['sign', 1],
      ['request', 2],
    ],
  );
  model.stories.find(({ id }) => id === 'payment')!.fixtures![0]!.values = {
    name: '新版',
  };
  const [updated] = resolveStoryTraces(model);
  expect(updated.traceDigest).not.toBe(trace.traceDigest);
  expect(updated.steps).toEqual(trace.steps);
  expect(trace.fixtures[0].values).toEqual({});
});

it('rejects a Domain participant in an unvalidated story', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  model.entities.push({
    type: 'entity',
    id: '42987ca3-9222-558d-a18b-3ba1f14b7967',
    key: 'thing.catalogue-entry',
    name: 'Catalogue Entry',
    label: '目录条目',
    category: 'participant',
    kind: 'thing',

    contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
  });
  model.stories.push({
    ...story,
    steps: [
      {
        ...story.steps[0],
        workObjectRef: '42987ca3-9222-558d-a18b-3ba1f14b7967',
      },
    ],
  });
  expect(() => resolveStoryTraces(model)).toThrow(
    "Unknown work object '42987ca3-9222-558d-a18b-3ba1f14b7967' at 'payment#sign'",
  );
});

it('expands nested forks through their exact anchor, including local ID reuse', () => {
  const model = createProcurementModel(),
    parent = createPaymentStory();
  const narration = '买方按采购合同发起付款申请。';
  parent.steps[1].narration = narration;
  model.stories.push(parent);
  model.stories.push({
    type: 'story',
    kind: 'breach_branch',
    id: 'child',
    title: '分期',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    forkedFrom: { storyId: parent.id, stepId: 'request' },
    steps: [{ ...parent.steps[2], basedOn: ['payment#request'] }],
  });
  model.stories.push({
    type: 'story',
    kind: 'breach_branch',
    id: 'grandchild',
    title: '复核',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    forkedFrom: { storyId: 'child', stepId: 'confirm' },
    steps: [{ ...parent.steps[2], basedOn: ['child#confirm'] }],
  });
  const steps = resolveStorySteps(model, 'grandchild');
  expect(steps.map((s) => [s.ref, s.sequence, s.origin])).toEqual([
    ['payment#sign', 1, 'fork_prefix'],
    ['payment#request', 2, 'fork_prefix'],
    ['child#confirm', 3, 'fork_prefix'],
    ['grandchild#confirm', 4, 'local'],
  ]);
  const trace = resolveStoryTraces(model, {
    gaps: ['186b3e07-8be8-5cea-ad93-f899c416d066: missing confirmation'],
  }).find((s) => s.flowId === 'grandchild')!;
  expect(trace.steps[1].gaps).toEqual([
    '186b3e07-8be8-5cea-ad93-f899c416d066: missing confirmation',
  ]);
  expect(trace.steps[1]).toMatchObject({
    actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
    activity: '发起',
    targetActorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    narration,
  });
  const step = trace.steps[1];
  expect(computeStepHash({ ...step, activity: '撤回' })).not.toBe(
    step.stepHash,
  );
  expect(
    computeStepHash({
      ...step,
      values: Object.fromEntries(Object.entries(step.values).reverse()),
    }),
  ).toBe(step.stepHash);
  expect(parent.steps[1].basedOn).toEqual(['sign']);
});

it('marks only explicit journeys with a reachable breach as exceptions and incomplete stories as fragments', () => {
  const model = createProcurementModel();
  const primary = createPaymentStory();
  const slot = '0085166c-6073-5b8f-9d86-fbe31383b602';
  model.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'evidence',
    key: 'role.receipt',
    id: slot,
    name: 'Receipt',
    label: '收据',
    contextRef: primary.primaryContextRef,
  });
  model.stories.push(
    primary,
    {
      ...primary,
      id: 'late',
      kind: 'breach_branch',
      forkedFrom: { storyId: primary.id, stepId: 'request' },
      steps: [{ ...primary.steps[2]!, basedOn: ['payment#request'] }],
    },
    { ...primary, id: 'remedy', prerequisites: [{ storyId: 'late' }] },
    {
      ...primary,
      id: 'provider',
      inputs: [{ id: 'input', entityRef: primary.steps[0]!.workObjectRef }],
    },
    {
      ...primary,
      id: 'caller',
      steps: [{ ...primary.steps[0]!, workObjectRef: slot }],
    },
    { ...primary, id: 'summary', prerequisites: [{ storyId: 'caller' }] },
  );
  for (const rootStoryId of ['payment', 'remedy'])
    model.journeys.push({
      type: 'journey',
      id: `case-${rootStoryId}`,
      title: rootStoryId,
      rootStoryId,
      prerequisiteBindings: [],
      roleBindings: [],
    });
  const traces = resolveStoryTraces(model);
  expect(
    traces.filter((flow) => flow.exception).map((flow) => flow.flowId),
  ).toEqual(['case-remedy']);
  expect(
    traces.filter((flow) => flow.fragment).map((flow) => flow.flowId),
  ).toEqual(['caller', 'provider', 'summary']);
});
