import { expect, it } from 'vitest';
import {
  bindStoryFlowsToRoutes,
  buildDeliveryRoutes,
} from '@evidence/api/delivery';
import { createAcceptanceModel } from '@evidence/api/testing';
import { createDomainGraph } from '@evidence/model-core';
import { acceptancePlanSchema } from './acceptancePlanSchema.js';
import { projectCompiledExample } from './compiledExamples.js';
import { projectAcceptanceTests } from './projectSuite.js';
import { AcceptanceCompileError } from './storyCompiler.js';
import { compileStoryPrefix } from './storyReadiness.js';

it('exports only the contiguous prefix, then advances past a waiting step when the frontier is filled', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const [signed, , frontier] = story.steps;
  story.steps.push({
    ...signed!,
    id: 'signed-again',
    sequence: 4,
    values: { ...signed!.values, id: 'second-contract' },
  });
  const clock = frontier!.asOf;
  delete frontier!.asOf;
  const partial = projectAcceptanceTests(model, undefined, story.id);
  expect(partial.partialStories[0]).toMatchObject({
    compiledPrefixLength: 2,
    frontierStepSequence: 3,
  });
  expect(partial.storyReadiness[0]?.steps.map(({ status }) => status)).toEqual([
    'compiled',
    'compiled',
    'frontier',
    'waiting_upstream',
  ]);
  expect(partial.storyReadiness[0]?.steps[3]?.ownGaps).toEqual([]);
  expect(
    partial.flows[0]?.steps.some(
      ({ ref }) => ref.includes('confirmed') || ref.includes('signed-again'),
    ),
  ).toBe(false);
  frontier!.asOf = clock;
  const complete = projectAcceptanceTests(model, undefined, story.id)
    .storyReadiness[0];
  expect(complete).toMatchObject({
    fullyReady: true,
    compiledPrefixLength: 4,
    modelingReadyPrefixLength: 4,
  });
  expect(complete?.frontierCategory).toBeUndefined();
});

it.each([
  ['9223372036854775807', 'HTTP request field'],
  ['10', 'HTTP request field'],
  [Number.MAX_SAFE_INTEGER + 1, 'invalid input'],
])(
  'identifies a quantity of %s as unavailable for an HTTP example',
  (quantity, reason) => {
    const model = createAcceptanceModel();
    const story = model.stories[0]!;
    story.steps[1]!.values.quantity = quantity;
    const readiness = projectAcceptanceTests(
      model,
      undefined,
      story.id,
      undefined,
      { isolatePrefixes: true },
    ).storyReadiness[0]!;
    expect(readiness).toMatchObject({
      compiledPrefixLength: 1,
      frontierCategory: 'example',
    });
    expect(readiness.steps[1]?.ownGaps).toContainEqual(
      expect.objectContaining({
        kind: 'invalid_example_attribute',
        fieldName: 'quantity',
        message: expect.stringContaining(reason),
      }),
    );
  },
);

it('publishes safe JSON numbers and rejects exact CEL results that cannot be sent in the HTTP response', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const request = story.steps[1]!;
  const confirmation = story.steps[2]!;
  const rule = model.rules.find(({ id }) => id === 'rule.total-amount')!;
  const attributeName = rule.target!.attribute;
  const entity = model.entities.find(
    ({ id }) => id === confirmation.workObjectRef,
  )!;
  entity.attributes!.find(({ name }) => name === attributeName)!.valueType =
    'int';
  rule.resultType = 'int';
  rule.expression = 'request.quantity';
  request.values.quantity = Number.MAX_SAFE_INTEGER;
  const ready = projectAcceptanceTests(model, undefined, story.id);
  expect(ready.storyReadiness[0]).toMatchObject({ fullyReady: true });
  expect(
    ready.flows[0]?.steps.find(({ ref }) => ref === `${story.id}#${request.id}`)
      ?.inputs.quantity,
  ).toBe(Number.MAX_SAFE_INTEGER);

  rule.expression = 'request.quantity + 1';
  const blocked = projectAcceptanceTests(model, undefined, story.id)
    .storyReadiness[0]!;
  expect(blocked).toMatchObject({
    compiledPrefixLength: 2,
    frontierCategory: 'example',
  });
  expect(blocked.steps[2]?.ownGaps).toContainEqual(
    expect.objectContaining({
      kind: 'invalid_example_attribute',
      fieldName: attributeName,
      message: expect.stringContaining('HTTP response field'),
    }),
  );
});

it('retains a waiting step’s own input gaps without attempting to publish it', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  delete story.steps[0]!.asOf;
  delete story.steps[1]!.values.quantity;
  const result = projectAcceptanceTests(model, undefined, story.id, undefined, {
    isolatePrefixes: true,
  });
  expect(result.flows).toEqual([]);
  expect(result.storyReadiness[0]?.steps[1]).toMatchObject({
    status: 'waiting_upstream',
    ownGaps: expect.arrayContaining([
      expect.objectContaining({
        kind: 'missing_required_input',
        fieldName: 'quantity',
      }),
    ]),
  });
});

it('prioritizes a causality gap over a missing rehearsal clock on the same step', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const step = story.steps[1]!;
  step.basedOn = ['not-a-prior-step'];
  delete step.asOf;
  const result = projectAcceptanceTests(model, undefined, story.id)
    .storyReadiness[0]!;
  expect(result).toMatchObject({
    compiledPrefixLength: 1,
    modelingReadyPrefixLength: 1,
    frontierStepSequence: 2,
    frontierCategory: 'modeling',
  });
  expect(
    result.steps[1]?.ownGaps.map(({ kind, category }) => [kind, category]),
  ).toEqual([
    ['missing_causal_dependency', 'modeling'],
    ['missing_as_of', 'example'],
  ]);
});

it('derives a modeling-ready prefix across consecutive missing rehearsal samples', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  delete story.steps[1]!.values.quantity;
  delete story.steps[2]!.asOf;
  const result = projectAcceptanceTests(model, undefined, story.id, undefined, {
    isolatePrefixes: true,
  }).storyReadiness[0]!;
  expect(result).toMatchObject({
    compiledPrefixLength: 1,
    modelingReadyPrefixLength: 3,
    frontierStepSequence: 2,
    frontierCategory: 'example',
  });
  expect(
    result.steps.slice(1).map(({ ownGaps }) => ownGaps.map(({ kind }) => kind)),
  ).toEqual([['missing_required_input'], ['missing_as_of']]);
  story.steps[2]!.basedOn = ['not-a-prior-step'];
  expect(
    projectAcceptanceTests(model, undefined, story.id, undefined, {
      isolatePrefixes: true,
    }).storyReadiness[0],
  ).toMatchObject({
    compiledPrefixLength: 1,
    modelingReadyPrefixLength: 2,
    frontierCategory: 'example',
  });
});

it('identifies legal parameter sources and aliases on the acceptance frontier', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  model.readStories = [];
  const [sign, request, confirmation] = story.steps;
  model.stories.unshift({
    ...story,
    id: 'request-history',
    steps: [sign!, request!],
  });
  story.prerequisites = [{ storyId: 'request-history', alias: 'original' }];
  story.steps = [
    {
      ...confirmation!,
      basedOn: ['typo#requested'],
      pathParameters: {
        salesPaymentRequestId: { stepRef: 'typo#requested', jsonpath: '$.id' },
      },
    },
  ];
  const readiness = projectAcceptanceTests(
    model,
    undefined,
    story.id,
    undefined,
    { isolatePrefixes: true },
  ).storyReadiness[0]!;
  const exported = acceptancePlanSchema.shape.data.shape.storyReadiness.parse(
    JSON.parse(JSON.stringify([readiness])),
  );
  expect(exported[0]?.steps.at(-1)?.ownGaps).toEqual(
    readiness.steps.at(-1)?.ownGaps,
  );
  expect(readiness.steps.at(-1)?.ownGaps).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        bindingDiagnostic: expect.objectContaining({
          location: expect.objectContaining({
            storyId: story.id,
            stepId: confirmation!.id,
          }),
          allowedBasedOn: ['original#signed', 'original#requested'],
          allowedPathParameters: [
            {
              name: 'paymentRequestId',
              entityRef: request!.workObjectRef,
              sources: [{ stepRef: 'original#requested', jsonpath: '$.id' }],
            },
          ],
          candidates: expect.arrayContaining([
            expect.objectContaining({
              entityRef: request!.workObjectRef,
              occurrences: [
                expect.objectContaining({
                  storyId: 'request-history',
                  stepRef: 'original#requested',
                  prerequisiteAlias: 'original',
                }),
              ],
              references: ['original#requested'],
            }),
          ]),
          issues: expect.arrayContaining([
            expect.objectContaining({
              code: 'invalid_reference',
              reference: 'typo#requested',
            }),
            expect.objectContaining({
              code: 'unknown_path_parameter',
              parameter: 'salesPaymentRequestId',
            }),
          ]),
        }),
      }),
    ]),
  );
  const corrected = story.steps[0]!;
  corrected.basedOn = ['original#requested'];
  corrected.pathParameters = {
    paymentRequestId: { stepRef: 'original#requested', jsonpath: '$.id' },
  };
  const result = projectAcceptanceTests(model, undefined, story.id, undefined, {
    isolatePrefixes: true,
  });
  expect(result.storyReadiness[0]?.fullyReady).toBe(true);
  const flow = result.flows.find(({ id }) => id === story.id)!;
  const emitted = flow.steps.find(({ ref }) => ref === 'original#requested')!;
  const confirmed = flow.steps.find(({ ref }) => ref === 'payment#confirmed')!;
  expect(confirmed.dependencies).toContain(emitted.ref);
  expect(emitted.captures[confirmed.parameters.paymentRequestId!]).toBe('$.id');
});

// Regression for 8ce8d7fec.
it.each([1, 2, 3, 4])(
  'finds derivation binding gaps with %i causal requests even without clocks',
  (count) => {
    const model = createAcceptanceModel();
    const story = model.stories[0]!;
    model.readStories = [];
    const [sign, request, confirmation] = story.steps;
    const requests = Array.from({ length: count }, (_, index) => ({
      ...request!,
      id: `request-${index + 1}`,
      sequence: index + 2,
      asOf: undefined,
    }));
    story.steps = [
      sign!,
      ...requests,
      {
        ...confirmation!,
        sequence: count + 2,
        basedOn: requests.map(({ id }) => id),
        asOf: undefined,
      },
    ];
    const result = projectAcceptanceTests(model, undefined, story.id)
      .storyReadiness[0]!;
    expect(result).toMatchObject({
      compiledPrefixLength: 1,
      frontierCategory: 'example',
      modelingReadyPrefixLength: count + (count === 1 ? 2 : 1),
    });
    expect(result.steps.at(-1)?.ownGaps).toMatchObject([
      ...(count === 1
        ? []
        : [
            {
              kind: 'unresolvable_derivation',
              category: 'modeling',
              message: expect.stringContaining(`found ${count}`),
            },
          ]),
      { kind: 'missing_as_of', category: 'example' },
    ]);
  },
);

// Regression for a2b172ea6. An unusable suffix can have authored examples of its own.
it.each([1, 2, 4, 7])(
  'publishes generated values only before the first rejected command at index %i',
  (frontier) => {
    const model = createAcceptanceModel();
    const story = model.stories[0]!;
    model.readStories = [];
    const sign = story.steps[0]!;
    story.steps = Array.from({ length: 9 }, (_, index) => ({
      ...sign,
      id: `signed-${index}`,
      sequence: index + 1,
      values:
        (index >= frontier && index - frontier < 2) || index === 0
          ? { id: 'agreement-first' }
          : {},
    }));
    const result = projectAcceptanceTests(model, undefined, story.id);
    const readiness = result.storyReadiness[0]!;
    expect(readiness.compiledPrefixLength).toBe(frontier);
    expect(readiness.steps[frontier]?.ownGaps).toMatchObject([
      { message: expect.stringContaining('409 state.conflict') },
    ]);

    const includeExample = projectCompiledExample(result);
    const { steps } = result.flows[0]!;
    for (const [index, step] of story.steps.entries()) {
      const example = includeExample({
        flowId: story.id,
        occurrenceId: `${story.id}#${step.id}`,
        storyId: story.id,
        stepId: step.id,
        storyKind: story.kind,
        label: step.id,
        expectedStatus: 201,
        value: { ...step.values, id: 'uncompiled', invented: 'foreign' },
      });
      if (index >= frontier) {
        expect(example).toBe(false);
        continue;
      }
      const actual = steps[index]!;
      expect(actual.generatedId).toBeTypeOf('string');
      expect(example).toMatchObject({
        value: { id: actual.generatedId, signed_at: step.asOf },
      });
      expect(example).not.toHaveProperty('value.invented');
    }
  },
);

it.each([false, true])(
  'only adds async polling results for a compiled receipt (%s)',
  (compiledReceipt) => {
    const model = createAcceptanceModel();
    const [story] = model.stories;
    const [, request, receipt] = story!.steps;
    const entity = model.entities.find(
      ({ id }) => id === request!.workObjectRef,
    );
    if (entity?.category !== 'evidence') throw new Error('Missing request');
    entity.asyncAcceptance = true;
    if (!compiledReceipt) receipt!.expect = { '$["total_amount"]': -1 };
    const projection = projectAcceptanceTests(model, undefined, story!.id);
    const steps = projection.flows[0]!.steps;
    const submitted = steps.find(({ status }) => status === 202)!;
    expect(projection.storyReadiness[0]?.compiledPrefixLength).toBe(
      compiledReceipt ? 3 : 2,
    );
    expect(
      submitted.asyncPoll?.results.map(({ afterStepRef }) => afterStepRef),
    ).toEqual(compiledReceipt ? ['payment#confirmed'] : []);
    expect(steps.some(({ ref }) => ref === 'payment#confirmed')).toBe(
      compiledReceipt,
    );
  },
);

it('stops at the first failure when a draft depends on a later step', () => {
  const model = createAcceptanceModel();
  const [story] = bindStoryFlowsToRoutes(model, buildDeliveryRoutes(model));
  const [first, later] = story!.steps;
  const draft = {
    ...story!,
    steps: [
      { ...first!, source: { ...first!.source, basedOn: [later!.ref] } },
      later!,
    ],
  };
  const compiled = projectAcceptanceTests(model);
  const attempts: number[] = [];
  const prefix = compileStoryPrefix(
    draft,
    ({ steps }) => {
      attempts.push(steps.length);
      if (steps.length === 1)
        throw new AcceptanceCompileError(
          later!.ref,
          'missing causal dependency',
          'missing_causal_dependency',
        );
      return {
        flow: compiled.flows[0]!,
        examples: compiled.examples,
      };
    },
    () => true,
    createDomainGraph(model),
  );
  expect(attempts).toEqual([1]);
  expect(prefix.flow).toBeUndefined();
  expect(prefix.readiness).toMatchObject({
    compiledPrefixLength: 0,
    frontierStepId: first!.stepId,
    frontierCategory: 'modeling',
  });
});

it('keeps zero-prefix and partial stories from blocking independent ready stories', () => {
  const model = createAcceptanceModel();
  const ready = model.stories[0]!;
  model.stories.push(
    {
      ...structuredClone(ready),
      id: 'partial',
      steps: [ready.steps[0]!, { ...ready.steps[1]!, asOf: undefined }],
    },
    {
      ...structuredClone(ready),
      id: 'early',
      steps: [{ ...ready.steps[0]!, asOf: undefined }, ...ready.steps.slice(1)],
    },
  );
  const projection = projectAcceptanceTests(model);
  expect(projection.incompleteStories[0]).toMatchObject({
    storyId: 'early',
    compiledPrefixLength: 0,
    frontierStepSequence: 1,
  });
  expect(projection.partialStories[0]).toMatchObject({
    storyId: 'partial',
    compiledPrefixLength: 1,
    frontierStepSequence: 2,
  });
  expect(
    projection.flows
      .filter(
        ({ origin, id }) =>
          origin === 'authored' && !model.readStories.some((s) => s.id === id),
      )
      .map(({ id }) => id)
      .sort(),
  ).toEqual(['partial', ready.id].sort());
});

it('compiles the full story before and after an assumption is confirmed', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  const target = story.steps[1]!;
  const assumption: NonNullable<typeof model.assumptions>[number] = {
    type: 'assumption',
    id: 'assumption.quantity',
    category: 'pricing_and_derivation',
    status: 'ai_assumed',
    impact: 'high',
    summary: '按实收数量结算',
    rationale: '委托单未写明结算依据。',
    currentChoice: '实收数量',
    alternatives: [
      { id: 'ordered', label: '下单数量', businessEffect: '客户承担短收风险' },
    ],
    targetRefs: [{ storyId: story.id, stepId: target.id }],
  };
  model.assumptions = [assumption];
  const readiness = () =>
    projectAcceptanceTests(model, undefined, story.id).storyReadiness[0]!;
  expect(readiness()).toMatchObject({
    compiledPrefixLength: 3,
    fullyReady: true,
  });
  assumption.status = 'user_confirmed';
  expect(readiness()).toMatchObject({
    compiledPrefixLength: 3,
    fullyReady: true,
  });
});

it('reports a wrong derived assertion as a rule failure with a complete example', () => {
  const model = createAcceptanceModel();
  const story = model.stories[0]!;
  story.steps[2]!.expect = { '$["total_amount"]': 440 };
  const report = projectAcceptanceTests(model, undefined, story.id)
    .storyReadiness[0]!;
  expect(report.compiledPrefixLength).toBe(2);
  expect(
    report.steps.every(({ ownGaps }) =>
      ownGaps.every(({ category }) => category !== 'example'),
    ),
  ).toBe(true);
  expect(report.steps[2]?.ownGaps[0]).toMatchObject({
    kind: 'rule_failure',
    fieldName: 'total_amount',
    ruleFailure: {
      ruleId: 'rule.total-amount',
      values: { actual: 440, expected: 500 },
    },
  });
});
