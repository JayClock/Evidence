import { fileURLToPath } from 'node:url';
import { buildDelivery } from '@evidence/api';
import { createAcceptanceModel } from '@evidence/api/testing';
import { readModelDirectory } from '@evidence/model-io';
import { expect, it } from 'vitest';
import { buildAcceptancePlan } from '../acceptancePlan.js';
import { validateImplementationPlan } from './implementationPlan.js';
import { implementationOccurrenceKey } from './implementationIdentity.js';
import { buildImplementationContext } from './implementationSlices.js';
import { validateInteractionSpec } from './interactionSpec.js';
import { projectAcceptanceTests } from '../projectSuite.js';

it('retains purchase branch constraints, HTTP totals and business prerequisites independently of frontend work', async () => {
  const { document: model, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../evidence-model-core/tests/fixtures/regression/commodity-rfp/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  const directOrder = model.stories.find(({ id }) => id === 'direct-order')!;
  const issueInvoice = directOrder.steps.find(({ id }) => id === 'issued')!;
  delete issueInvoice.asOf;
  const delivery = buildDelivery(model);
  const plan = buildAcceptancePlan(
    model,
    projectAcceptanceTests(model, delivery.routes, undefined, delivery.openapi),
  );
  const context = buildImplementationContext({ model, delivery, plan });
  const implementation = validateImplementationPlan(
    JSON.parse(JSON.stringify(context.implementationPlan)),
  );
  const direct = { flowId: 'direct-order', occurrenceId: 'direct-order#sign' };
  const fromQuote = {
    flowId: 'order-from-quotation',
    occurrenceId: 'order-from-quotation#sign',
  };
  const card = context.slices.find(({ data }) =>
    data.cases.some(
      ({ flowId, occurrenceId }) =>
        flowId === direct.flowId && occurrenceId === direct.occurrenceId,
    ),
  )!;
  const { interactions, summary, sliceKey } = card.data;
  validateInteractionSpec({
    kind: 'InteractionSpec',
    source: context.source,
    data: { interactions, summary, sliceKey },
  });
  const tasks = implementation.data.tasks.filter(
    (task) => task.sliceKey === sliceKey,
  );
  const client = tasks.find((task) => task.responsibility === 'client')!;
  const service = tasks.find((task) => task.responsibility === 'service')!;
  const verification = tasks.find(
    (task) => task.responsibility === 'verification',
  )!;
  expect(client.completionCriteria).toEqual(client.operationRefs);
  expect(client.obligationRefs).toEqual([]);
  expect(verification.requires).toEqual([service.taskId]);
  expect(verification.obligationRefs).toEqual(service.obligationRefs);
  expect(verification.completionCriteria).toEqual(
    verification.obligationRefs.map(({ obligationId }) => obligationId),
  );
  const signFor = (occurrence: typeof direct) =>
    interactions.find(({ occurrences }) =>
      occurrences.some(
        (item) =>
          implementationOccurrenceKey(item) ===
          implementationOccurrenceKey(occurrence),
      ),
    )!;
  const directSign = signFor(direct);
  const quoteSign = signFor(fromQuote);
  expect(directSign.interactionId).not.toBe(quoteSign.interactionId);
  expect(quoteSign.prerequisites).toContain(
    'order-from-quotation-procurement-negotiation#quote',
  );
  expect(directSign.prerequisites).not.toContain(
    'order-from-quotation-procurement-negotiation#quote',
  );
  for (const [occurrence, quantity, unitPrice, total] of [
    [direct, 3, 1500, 4500],
    [fromQuote, 12, 1250, 15000],
  ] as const) {
    const sign = signFor(occurrence);
    const item = card.data.cases.find(
      (item) =>
        implementationOccurrenceKey(item) ===
        implementationOccurrenceKey(occurrence),
    )!;
    expect(client.occurrences).toContainEqual(occurrence);
    expect(client.completionCriteria).toContain(item.step.route.operationId);
    expect(sign.roleRefs).toEqual([item.step.actingRoleRef]);
    expect(sign.inputs).toContainEqual(
      expect.objectContaining({
        fieldRef: 'unit_price_minor',
        writable: true,
      }),
    );
    expect(sign.inputs).toContainEqual(
      expect.objectContaining({
        fieldRef: 'total_amount_minor',
        source: 'service',
        writable: false,
      }),
    );
    expect(sign.outcomes).toContainEqual(
      expect.objectContaining({
        kind: 'accepted',
        source: 'service',
        factRef: `${item.step.route.entityRef}.total_amount_minor`,
      }),
    );
    expect(item.step).toMatchObject({
      status: 201,
      inputs: { quantity, unit_price_minor: unitPrice },
    });
    expect(item.step.inputs).not.toHaveProperty('total_amount_minor');
    const amount = item.obligations.find(
      ({ assertion }) => assertion.target === '$["total_amount_minor"]',
    )!;
    expect(amount.assertion).toMatchObject({
      kind: 'json-equal',
      expected: total,
    });
    expect(verification.obligationRefs).toContainEqual({
      kind: 'acceptance',
      obligationId: amount.obligationId,
    });
  }
  const issue = implementationOccurrenceKey({
    flowId: direct.flowId,
    occurrenceId: 'direct-order#issued',
  });
  expect(implementation.data.gaps).toContainEqual(
    expect.objectContaining({
      kind: 'uncompiled',
      refs: expect.arrayContaining([issue]),
    }),
  );
  expect(
    verification.occurrences.some(({ flowId }) =>
      plan.data.flows.some(
        (flow) => flow.id === flowId && flow.origin === 'derived',
      ),
    ),
  ).toBe(true);
});

it('explains missing business sources when only service discovery remains', () => {
  const model = createAcceptanceModel();
  model.stories = [];
  model.readStories = [];
  const delivery = buildDelivery(model);
  const plan = buildAcceptancePlan(
    model,
    projectAcceptanceTests(model, delivery.routes, undefined, delivery.openapi),
  );
  const { implementationPlan } = buildImplementationContext({
    model,
    delivery,
    plan,
  });
  const { tasks, gaps } = implementationPlan.data;
  expect(tasks).toEqual([]);
  expect(gaps).toContainEqual(
    expect.objectContaining({ kind: 'missing-source' }),
  );
  implementationPlan.data.gaps = [];
  expect(() => validateImplementationPlan(implementationPlan)).toThrow(
    'no HTTP verification or business gaps',
  );
});
