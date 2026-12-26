import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { executeOperator } from '../operators/execute.js';
import { createReadStorySynthesizer } from '../operators/readStorySynthesizer.js';
import { previewFlowRename } from '../operators/renameFlow.js';
import type { OperatorCommand } from '../operators/registry.js';
import { applyModelPatches } from './jsonPatches.js';
import { runMutation } from '../testing/runMutation.js';
import { removeAttributeMutator } from '../mutations/attributeMutations.js';
import { deleteRuleMutator } from '../mutations/ruleMutations.js';
import { createModelSession } from './createModelSession.js';

function paymentSession() {
  const document = createProcurementModel();
  const story = createPaymentStory();
  const payment = document.entities.find((e) => e.key === 'request.payment')!;
  payment.attributes!.push({
    name: 'memo',
    label: '备注',
    meaning: '付款备注',
    valueType: 'string',
    required: false,
  });
  story.steps[1]!.values.memo = '首款';
  document.stories.push(story);
  const session = createModelSession({ document });
  const request = () => session.getDocument().stories[0]!.steps[1]!;
  const edit = (patch: {
    values?: Record<string, unknown>;
    removeValues?: string[];
    replaceValues?: Record<string, unknown>;
  }) =>
    session.dispatch({
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            storyId: story.id,
            steps: { upsert: [{ id: 'request', ...patch }] },
          },
        ],
      },
    });
  return { session, request, edit };
}

it('clears only the requested description and keeps derived read records intact on undo', () => {
  const document = createProcurementModel();
  const story = { ...createPaymentStory(), description: '原说明' };
  const [step] = story.steps;
  document.stories.push(story);
  document.readStories.push({
    type: 'read_story',
    id: 'payment-read',
    title: '付款查阅',
    origin: 'ai_derived',
    primaryContextRef: story.primaryContextRef,
    steps: [
      {
        id: 'read',
        sequence: 1,
        readKind: 'canonical_detail',
        actorRef: step.actorRef,
        targetEntityRef: step.workObjectRef,
      },
    ],
  });
  const { document: changed, inversePatches } = executeOperator(
    document,
    {
      operator: 'upsert_stories',
      input: {
        descriptions: [{ type: story.type, id: story.id, description: null }],
      },
    },
    () => [],
  );
  expect(changed.stories[0]).toEqual(createPaymentStory());
  expect(changed.readStories).toEqual(document.readStories);
  expect(applyModelPatches(changed, inversePatches)).toEqual(document);
});

it('refreshes companion reads for rule edits and preserves explicit rename and deletion behavior', () => {
  const document = createProcurementModel();
  const story = createPaymentStory();
  document.stories.push(story);
  const session = createModelSession({
    document,
    maintainReads: createReadStorySynthesizer(({ rules, stories }) => {
      const payment = stories[0]!;
      const step = payment.steps[0]!;
      return [
        {
          type: 'read_story',
          id: `${payment.id}-read`,
          title: rules.find(({ id }) => id === 'rule.contract-total')!.label,
          origin: 'ai_derived',
          primaryContextRef: payment.primaryContextRef,
          prerequisites: [{ storyId: payment.id }],
          steps: [
            {
              id: 'read',
              sequence: 1,
              readKind: 'canonical_detail',
              actorRef: step.actorRef,
              targetEntityRef: step.workObjectRef,
              sourceStepRef: `${payment.id}#${step.id}`,
            },
          ],
        },
      ];
    }),
  });
  const label = '汇总采购协议总额';
  session.dispatch({
    operator: 'mutate_rules',
    input: { upsert: [{ ruleId: 'rule.contract-total', patch: { label } }] },
  });
  const maintained = session.getDocument();
  expect(maintained.readStories).toMatchObject([
    { id: 'payment-read', title: label },
  ]);
  const rename = {
    source: { kind: 'story', id: story.id },
    mode: 'id',
    newId: 'procurement-payment',
  } as const;
  const { previewRevision } = previewFlowRename(maintained, rename);
  session.dispatch({
    operator: 'rename_flow',
    input: { rename, previewRevision },
  });
  const renamed = session.getDocument();
  expect(renamed.readStories).toMatchObject([
    {
      id: 'payment-read',
      prerequisites: [{ storyId: rename.newId }],
      steps: [{ sourceStepRef: 'procurement-payment#sign' }],
    },
  ]);
  session.dispatch({
    operator: 'delete_stories',
    input: { storyIds: ['payment-read'] },
  });
  expect(session.getDocument().readStories).toEqual([]);
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(renamed);
});

it('keeps submitted payment independent while promoting the requested amount to an upstream reference', () => {
  const { session, request } = paymentSession();
  const original = session.getDocument();
  session.dispatch({
    operator: 'upsert_entities',
    input: {
      entities: [
        {
          ref: 'request.payment',
          attributes: {
            upsert: [
              {
                attributeName: 'requested_minor_units',
                patch: {
                  source: {
                    kind: 'reference',
                    entityRef: original.stories[0]!.steps[0]!.workObjectRef,
                    attribute: 'total_minor_units',
                  },
                },
              },
            ],
          },
        },
      ],
    },
  });
  expect(request().values).toEqual({
    memo: '首款',
    expired_at: '2026-01-01T01:00:00Z',
  });
  expect(request().expect).toEqual({ '$.requested_minor_units': 200 });
  expect(session.getDocument().stories[0]!.steps[2]!.values).toEqual({
    paid_minor_units: 200,
  });
  expect(session.undo()).toBe(true);
  expect(session.getDocument()).toEqual(original);
});

it('does not replace a conflicting assertion when a field becomes a reference', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  story.steps[1]!.expect = { '$.requested_minor_units': 300 };
  model.stories.push(story);
  const session = createModelSession({ document: model });
  const before = session.getDocument();
  expect(() =>
    session.dispatch({
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            ref: 'request.payment',
            keyDataSources: [
              {
                attribute: 'requested_minor_units',
                decision: {
                  kind: 'direct',
                  source: {
                    kind: 'reference',
                    entityRef: story.steps[0]!.workObjectRef,
                    attribute: 'total_minor_units',
                  },
                },
              },
            ],
          },
        ],
      },
    }),
  ).toThrow(/样本与预期值冲突/);
  expect(session.getDocument()).toBe(before);
});

it('merges local sample fields and makes explicit deletion and replacement reversible', () => {
  const { session, request, edit } = paymentSession();
  const original = request();
  edit({ values: { requested_minor_units: 350 } });
  expect(request()).toEqual({
    ...original,
    values: { ...original.values, requested_minor_units: 350 },
  });
  const merged = request();
  edit({ values: {} });
  expect(request()).toEqual(merged);
  edit({
    removeValues: ['memo'],
    values: { requested_minor_units: 400 },
  });
  const replacement = {
    requested_minor_units: 400,
    expired_at: original.values.expired_at,
  };
  expect(request().values).toEqual(replacement);
  expect(session.undo()).toBe(true);
  expect(request()).toEqual(merged);
  expect(session.redo()).toBe(true);
  expect(request()).not.toHaveProperty('removeValues');
  expect(request().values).not.toHaveProperty('memo');
  expect(session.undo()).toBe(true);
  edit({ replaceValues: replacement });
  expect(request().values).toEqual(replacement);
  expect(request()).not.toHaveProperty('replaceValues');
  expect(session.undo()).toBe(true);
  expect(request()).toEqual(merged);
});

it('allows explicitly clearing a sample when its inputs are optional', () => {
  const document = createProcurementModel();
  const story = createPaymentStory();
  document.stories.push(story);
  const confirmation = document.entities.find(
    (e) => e.key === 'confirmation.payment',
  )!;
  confirmation.attributes!.find(
    (a) => a.name === 'paid_minor_units',
  )!.required = false;
  const next = executeOperator(document, {
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          storyId: story.id,
          steps: { upsert: [{ id: 'confirm', replaceValues: {} }] },
        },
      ],
    },
  });
  expect(next.document.stories[0]!.steps[2]!.values).toEqual({});
});

it('rejects conflicting or unknown sample edits without changing history', () => {
  const { session, edit } = paymentSession();
  const before = session.getDocument();
  for (const patch of [
    {
      values: { requested_minor_units: 150 },
      removeValues: ['requested_minor_units'],
    },
    { replaceValues: {}, values: {} },
    { replaceValues: {}, removeValues: ['expired_at'] },
    { removeValues: ['memo', 'unknown'] },
    { removeValues: ['memo', 'memo'] },
    { removeValues: ['requested_minor_units'] },
    { replaceValues: {} },
  ]) {
    expect(() => edit(patch)).toThrow();
    expect(session.getDocument()).toBe(before);
  }
  expect(session.undo()).toBe(false);
});

it('rolls back broken dependencies and fork anchors and records edits in session history', () => {
  const document = createProcurementModel();
  const story = createPaymentStory();
  document.stories.push(story);
  const fork = executeOperator(document, {
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          story: {
            type: 'story',
            kind: 'breach_branch',
            ...{
              id: 'child',
              title: '子故事',
              primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
              forkedFrom: {
                storyId: story.id,
                stepId: 'request',
                triggerRuleRef: 'rule.payment-completed',
              },
              steps: [{ ...story.steps[2], basedOn: ['payment#request'] }],
            },
          },
        },
      ],
    },
  });
  const before = fork.document;
  const session = createModelSession({ document: before });
  const rejected: OperatorCommand[] = [
    { operator: 'delete_stories', input: { storyIds: [story.id] } },
    {
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            storyId: story.id,
            steps: { remove: ['request'] },
          },
        ],
      },
    },
    {
      operator: 'delete_entities',
      input: {
        entityRefs: ['462c8452-5d3d-53b2-a9a6-e4450c3c83f1'],
        cascade: true,
      },
    },
    {
      operator: 'upsert_stories',
      input: {
        stories: [
          {
            kind: 'fulfillment',
            storyId: story.id,
            steps: { order: ['confirm', 'request', 'sign'] },
          },
        ],
      },
    },
  ];
  for (const command of rejected) {
    expect(() => session.dispatch(command)).toThrow();
    expect(session.getDocument()).toBe(before);
  }
  expect(() =>
    runMutation(before, (draft) =>
      removeAttributeMutator(
        draft,
        '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        'paid_minor_units',
        { cascade: true },
      ),
    ),
  ).toThrow();
  expect(() =>
    runMutation(before, (draft) =>
      deleteRuleMutator(draft, 'rule.payment-completed', { cascade: true }),
    ),
  ).toThrow();
  session.dispatch({
    operator: 'upsert_stories',
    input: {
      stories: [
        { kind: 'fulfillment', story: { ...before.stories[1], title: '逾期' } },
      ],
    },
  });
  expect(session.undo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('子故事');
  expect(session.redo()).toBe(true);
  expect(session.getDocument().stories[1].title).toBe('逾期');
  session.dispatch({
    operator: 'delete_stories',
    input: { storyIds: ['child'] },
  });
  session.dispatch({
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          storyId: story.id,
          steps: { remove: ['confirm'] },
        },
      ],
    },
  });
  expect(session.getDocument().stories[0].steps).toHaveLength(2);
});
