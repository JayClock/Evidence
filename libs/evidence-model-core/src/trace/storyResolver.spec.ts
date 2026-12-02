import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import {
  computeStepHash,
  resolveStoryTraces,
  resolveStorySteps,
} from './storyResolver.js';
import { createStory, forkStory } from '../mutations/storyMutations.js';

it('numbers successful visits in business stories and keeps the full acceptance trace', () => {
  const model = createProcurementModel();
  const primary = createPaymentStory();
  const rejected = { ...primary.steps[2], id: 'denied', expectedStatus: 422 };
  primary.steps.splice(2, 0, rejected);
  primary.steps[3].sequence = 4;
  model.stories.push(
    primary,
    {
      ...primary,
      id: 'rejection',
      kind: 'negative',
      steps: [rejected],
      forkedFrom: { storyId: primary.id, stepId: 'request' },
    },
    {
      ...primary,
      id: 'late',
      kind: 'breach_branch',
      steps: [{ ...rejected, id: 'remedy', expectedStatus: 201 }],
      forkedFrom: { storyId: primary.id, stepId: 'confirm' },
    },
  );
  const flows = resolveStoryTraces(model, undefined, 'business');
  expect(flows.map((flow) => flow.flowId)).toEqual(['late', 'payment']);
  expect(flows[0].steps.map((step) => [step.stepId, step.sequence])).toEqual([
    ['sign', 1],
    ['request', 2],
    ['confirm', 3],
    ['remedy', 4],
  ]);
  const all = resolveStoryTraces(model);
  expect(all.map((flow) => flow.flowId)).toContain('rejection');
  expect(all.find((flow) => flow.flowId === 'payment')?.steps[2]).toMatchObject(
    { stepId: 'denied', expectedStatus: 422, sequence: 3 },
  );
});

it('pins the fingerprints of v9 evidence steps', () => {
  const model = createProcurementModel();
  model.stories.push(createPaymentStory());
  const [flow] = resolveStoryTraces(model);
  expect(flow.steps.map(({ stepHash }) => stepHash)).toEqual([
    'sha256:63098248a968c79b3258a0752723f29c2835556b0655ca5b230e4554a736c6c7',
    'sha256:2be6e78afe60f515b77a227722a0b4ea9a4ae81faee7bbdb2e349a83a64ad382',
    'sha256:389e58011b2b66946243fd3ffa2cdf4ad28052ffefc8a64b36f24a8e498f0330',
  ]);
});

it.each(['party', 'thing'] as const)(
  'resolves a creatable Domain %s without assigning an evidence responsibility',
  (kind) => {
    const model = createProcurementModel();
    const workObjectRef = '42987ca3-9222-558d-a18b-3ba1f14b7967';
    const contextRef = '2da449be-a588-5bae-a003-e992e75c00de';
    model.entities.push({
      type: 'entity',
      id: workObjectRef,
      key: `${kind}.catalogue-entry`,
      name: 'Catalogue Entry',
      label: '目录条目',
      category: 'participant',
      kind,
      lifecycle: 'creatable',
      contextRef,
    });
    const story = createPaymentStory();
    createStory(model, {
      ...story,
      steps: [
        {
          id: 'register',
          sequence: 1,
          actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
          activity: '登记',
          workObjectRef,
          asOf: story.steps[0].asOf,
          basedOn: [],
          values: {},
        },
      ],
    });
    const [trace] = resolveStoryTraces(model, undefined, 'business');
    expect(trace.involvedContextRefs).toEqual([contextRef]);
    expect(trace.steps[0]).toMatchObject({
      entityId: workObjectRef,
      entityKind: kind,
      contextRef,
      responsibleRoleRef: undefined,
    });
  },
);

it('rejects a readonly Domain participant in an unvalidated story', () => {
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
    lifecycle: 'readonly',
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
  createStory(model, parent);
  forkStory(model, {
    id: 'child',
    title: '分期',
    forkedFrom: { storyId: parent.id, stepId: 'request' },
    steps: [{ ...parent.steps[2], basedOn: ['payment#request'] }],
  });
  forkStory(model, {
    id: 'grandchild',
    title: '复核',
    forkedFrom: { storyId: 'child', stepId: 'confirm' },
    steps: [{ ...parent.steps[2], basedOn: ['child#confirm'] }],
  });
  const steps = resolveStorySteps(model, 'grandchild');
  expect(steps.map((s) => [s.ref, s.sequence, s.inherited])).toEqual([
    ['payment#sign', 1, true],
    ['payment#request', 2, true],
    ['child#confirm', 3, true],
    ['grandchild#confirm', 4, false],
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
