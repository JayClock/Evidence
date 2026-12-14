import { describe, expect, it } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';
import { sliceDocumentByContext } from './contextSlice.js';

describe('sliceDocumentByContext', () => {
  it('scopes every top-level collection and keeps whole stories relevant to the context', () => {
    const model = createProcurementModel();
    const [procurement, catalogue] = model.manifest.entryContextRefs;
    const payment = createPaymentStory();
    const [sign] = payment.steps;
    const product = model.entities.find(({ key }) => key === 'thing.product')!;
    const buyerAgent = model.entities.find(
      ({ key }) => key === 'party.buyer-agent',
    )!;
    const catalogueStep = {
      ...sign,
      actorRef: buyerAgent.id,
      targetActorRef: undefined,
      workObjectRef: product.id,
    };
    const crossing = {
      ...payment,
      id: 'crossing',
      primaryContextRef: catalogue,
      steps: [catalogueStep, payment.steps[1]],
    };
    model.stories = [
      payment,
      {
        ...payment,
        id: 'catalogue',
        primaryContextRef: catalogue,
        steps: [catalogueStep],
      },
      crossing,
      {
        ...payment,
        id: 'target-only',
        primaryContextRef: catalogue,
        steps: [{ ...catalogueStep, targetActorRef: sign.actorRef }],
      },
      { ...payment, id: 'primary-only', steps: [catalogueStep] },
    ];
    model.relationships.push({
      ...model.relationships[0],
      id: 'relation.catalogue',
      sourceRef: buyerAgent.id,
      targetRef: product.id,
    });
    model.rules.push({
      ...model.rules[0],
      id: 'rule.catalogue',
      contextRef: catalogue,
    });

    const slice = sliceDocumentByContext(model, { contextRef: procurement });
    const collections = {
      entities: slice.entities.map(({ key }) => key),
      relationships: slice.relationships.map(({ id }) => id),
      rules: slice.rules.map(({ id }) => id),
      stories: slice.stories.map(({ id }) => id),
      readStories: slice.readStories.map(({ id }) => id),
      journeys: slice.journeys.map(({ id }) => id),
    } satisfies {
      [Key in keyof typeof slice as (typeof slice)[Key] extends unknown[]
        ? Key
        : never]: unknown[];
    };
    expect(collections).toEqual({
      entities: [
        'context.procurement',
        'contract.procurement',
        'role.buyer',
        'role.seller',
        'request.payment',
        'confirmation.payment',
        'evidence.bank-slip',
        'role.catalogue-item',
      ],
      relationships: [
        'relation.request-references-contract',
        'relation.confirmation-references-request',
        'relation.slip-references-request',
      ],
      rules: ['rule.payment-completed', 'rule.contract-total'],
      stories: ['payment', 'crossing', 'target-only', 'primary-only'],
      readStories: [],
      journeys: [],
    });
    expect(slice.stories[1]).toEqual(crossing);
    expect(slice.manifest).toBe(model.manifest);
  });

  it('lets callers omit rules and stories independently, even without a context', () => {
    const model = createProcurementModel();
    model.stories.push(createPaymentStory());
    expect(sliceDocumentByContext(model)).toBe(model);
    expect(sliceDocumentByContext(model, { includeStories: false })).toEqual({
      ...model,
      stories: [],
      readStories: [],
      journeys: [],
    });
    expect(sliceDocumentByContext(model, { includeRules: false })).toEqual({
      ...model,
      rules: [],
    });
    expect(
      sliceDocumentByContext(model, {
        contextRef: model.manifest.entryContextRefs[0],
        includeStories: false,
        includeRules: false,
      }),
    ).toMatchObject({ rules: [], stories: [] });
  });

  // Regression for 034ffa4d7. A single matching reference retains the entire story.
  it('retains exactly the stories that touch the selected context', () => {
    const model = createProcurementModel();
    const [localContext, otherContext] = model.manifest.entryContextRefs;
    const local = model.entities.find(({ key }) => key === 'role.buyer')!.id;
    const other = model.entities.find(
      ({ key }) => key === 'party.buyer-agent',
    )!.id;
    const payment = createPaymentStory();
    for (let matches = 0; matches < 16; matches++) {
      const story = {
        ...payment,
        primaryContextRef: matches & 1 ? localContext : otherContext,
        steps: [
          {
            ...payment.steps[0],
            actorRef: other,
            workObjectRef: other,
            targetActorRef: undefined,
          },
          {
            ...payment.steps[1],
            actorRef: matches & 2 ? local : other,
            workObjectRef: matches & 4 ? local : other,
            targetActorRef: matches & 8 ? local : undefined,
          },
        ],
      };
      model.stories = [story];
      const slice = sliceDocumentByContext(model, { contextRef: localContext });
      expect(slice.stories, `matching references: ${matches}`).toEqual(
        matches ? [story] : [],
      );
      if (matches) expect(slice.stories[0]).toBe(story);
    }
  });
});
