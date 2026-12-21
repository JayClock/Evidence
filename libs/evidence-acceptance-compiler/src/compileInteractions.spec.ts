import { fileURLToPath } from 'node:url';
import { buildDelivery } from '@evidence/api';
import { readModelDirectory } from '@evidence/model-io';
import { expect, it } from 'vitest';
import { buildAcceptancePlan } from './acceptancePlan.js';
import { validateImplementationPlan } from './implementationPlan.js';
import { implementationOccurrenceKey } from './implementationIdentity.js';
import { buildImplementationContext } from './implementationSlices.js';
import { validateInteractionAcceptancePlan } from './interactionAcceptancePlan.js';
import { validateInteractionSpec } from './interactionSpec.js';
import { projectAcceptanceTests } from './projectSuite.js';

it('retains the exact purchase branch, payload, observed total and implementation prerequisites', async () => {
  const { document: model } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../examples/commodity-rfp/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  const directOrder = model.stories.find(({ id }) => id === 'direct-order')!;
  const quotedOrder = model.stories.find(
    ({ id }) => id === 'order-from-quotation',
  )!;
  const directStep = directOrder.steps.find(({ id }) => id === 'sign')!;
  const quotedStep = quotedOrder.steps.find(({ id }) => id === 'sign')!;
  const buyer = directStep.actorRef;
  for (const step of [directStep, quotedStep]) {
    step.observations = [
      {
        id: 'show-total',
        observerRef: buyer,
        requirement: 'visible',
        trigger: 'after-action',
        field: 'total_amount_minor',
      },
    ];
  }
  quotedStep.observations!.push({
    id: 'accept-before-quote',
    observerRef: quotedStep.actorRef,
    requirement: 'unavailable',
    trigger: 'entry',
  });
  model.entities
    .find(({ id }) => id === directStep.workObjectRef)!
    .attributes!.push({
      name: 'note',
      label: 'Note',
      meaning: 'An optional purchase order note',
      valueType: 'string',
      required: false,
    });
  directStep.observations!.push({
    id: 'show-note',
    observerRef: buyer,
    requirement: 'visible',
    trigger: 'after-action',
    field: 'note',
  });
  const issueInvoice = directOrder.steps.find(({ id }) => id === 'issued')!;
  delete issueInvoice.asOf;
  issueInvoice.observations = [
    {
      id: 'invoice-ready',
      observerRef: buyer,
      requirement: 'available',
      trigger: 'after-action',
    },
  ];
  const delivery = buildDelivery(model);
  const plan = buildAcceptancePlan(
    model,
    projectAcceptanceTests(model, delivery.routes, undefined, delivery.openapi),
  );
  const context = buildImplementationContext({ model, delivery, plan });
  const { implementationPlan, interactionAcceptancePlan } = context;
  const implementation = validateImplementationPlan(
    JSON.parse(JSON.stringify(implementationPlan)),
  );
  const acceptance = validateInteractionAcceptancePlan(
    JSON.parse(JSON.stringify(interactionAcceptancePlan)),
  );
  const direct = { flowId: 'direct-order', occurrenceId: 'direct-order#sign' };
  const fromQuote = {
    flowId: 'order-from-quotation',
    occurrenceId: 'order-from-quotation#sign',
  };
  const card = context.slices.find(({ data }) =>
    data.cases.some(
      ({ flowId, step }) =>
        flowId === direct.flowId &&
        step.provenance.stepRef === 'sign' &&
        step.route.method !== 'GET',
    ),
  )!;
  const { interactions, summary, sliceKey } = card.data;
  validateInteractionSpec({
    kind: 'InteractionSpec',
    source: context.source,
    data: { interactions, summary, sliceKey },
  });
  const sceneFor = (occurrence: typeof direct) =>
    acceptance.data.scenes.find(
      ({ occurrence: item }) =>
        implementationOccurrenceKey(item) ===
        implementationOccurrenceKey(occurrence),
    );
  const directSign = sceneFor(direct)!;
  const quoteSign = sceneFor(fromQuote)!;
  expect(directSign).toBeDefined();
  expect(quoteSign).toBeDefined();
  expect(directSign.interactionId).not.toBe(quoteSign.interactionId);
  expect(quoteSign.prerequisites.length).toBeGreaterThan(
    directSign.prerequisites.length,
  );
  const obligationOf = (scene: typeof directSign, kind: 'request' | 'value') =>
    acceptance.data.clientObligations.find(
      (entry) =>
        scene.clientObligationRefs.includes(entry.clientObligationId) &&
        entry.observationKind === kind &&
        (kind !== 'value' || entry.observationRef === 'show-total'),
    );
  const directRequest = obligationOf(directSign, 'request');
  expect(directRequest?.expected).toMatchObject({
    fields: { unit_price_minor: 1500 },
    forbidden: expect.arrayContaining([
      'id',
      'signed_at',
      'total_amount_minor',
    ]),
  });
  expect(directRequest?.expected).toEqual({
    fields: Object.fromEntries(
      directSign.inputs.map(({ fieldRef, value }) => [fieldRef, value]),
    ),
    forbidden: expect.any(Array),
  });
  expect(obligationOf(quoteSign, 'request')?.expected).toMatchObject({
    fields: { unit_price_minor: 1250 },
  });
  expect(obligationOf(directSign, 'value')).toMatchObject({
    expected: 4500,
    target: '/total_amount_minor',
  });
  expect(obligationOf(quoteSign, 'value')).toMatchObject({
    expected: 15000,
    target: '/total_amount_minor',
  });
  expect(obligationOf(quoteSign, 'value')?.sourceObligationRefs).toEqual([
    expect.stringContaining('order-from-quotation/'),
  ]);
  expect(
    acceptance.data.clientObligations
      .filter(
        ({ occurrence, observationKind }) =>
          occurrence.flowId === direct.flowId &&
          occurrence.occurrenceId.includes('bill'),
      )
      .map(({ observationKind }) => observationKind),
  ).toContain('request');
  const note = acceptance.data.clientObligations.find(
    ({ observationRef }) => observationRef === 'show-note',
  );
  expect(note).toMatchObject({
    occurrence: direct,
    observationKind: 'value',
    target: '/note',
  });
  expect(directSign.clientObligationRefs).toContain(note!.clientObligationId);
  expect(acceptance.data.gaps).toContainEqual(
    expect.objectContaining({
      kind: 'missing-observation',
      refs: expect.arrayContaining([
        implementationOccurrenceKey(direct),
        'show-note',
      ]),
    }),
  );
  const issue = implementationOccurrenceKey({
    flowId: direct.flowId,
    occurrenceId: 'direct-order#issued',
  });
  for (const { data } of [implementation, acceptance]) {
    expect(data.gaps).toContainEqual(
      expect.objectContaining({
        kind: 'uncompiled',
        refs: expect.arrayContaining([issue, 'invoice-ready']),
      }),
    );
  }
  const availability = acceptance.data.clientObligations.find(
    ({ observationRef }) => observationRef === 'accept-before-quote',
  );
  expect(availability).toMatchObject({
    occurrence: fromQuote,
    observationKind: 'availability',
    timing: 'entry',
    expected: false,
  });
  expect(quoteSign.actions[0]).toEqual({
    kind: 'observe',
    clientObligationRef: availability!.clientObligationId,
  });
  const verification = implementation.data.tasks.find(
    (task) =>
      task.sliceKey === sliceKey && task.responsibility === 'verification',
  )!;
  expect(verification.requires).toContain(
    implementation.data.tasks.find(
      (task) => task.sliceKey === sliceKey && task.responsibility === 'service',
    )?.taskId,
  );
  expect(
    verification.occurrences.some(({ flowId }) =>
      plan.data.flows.some(
        (flow) => flow.id === flowId && flow.origin === 'derived',
      ),
    ),
  ).toBe(true);
});
