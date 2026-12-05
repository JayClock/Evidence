import { selectAllRoutes } from '../testing/selectedRoutes.js';
import type { HypermediaFormat } from '../hypermedia/format.js';
import { describe, expect, it } from 'vitest';
import { fullLifecycleIndex } from '../testing/fixtures.js';
import { planContextDelivery } from './contextPlan.js';
import { buildDeliveryRoutes } from '../projection/routes.js';
import { computeLockedRouteIds } from '../projection/routeSelection.js';

async function planSelectedContexts(
  model: Parameters<typeof planContextDelivery>[0],
  format?: HypermediaFormat,
) {
  return planContextDelivery(
    model,
    format,
    selectAllRoutes((await fullLifecycleIndex()).document),
  );
}

const catalog = 'f1ce3090-1166-55d6-ab37-36bcecda11bd';
const sourcing = '35c9520e-e827-5d80-9f42-d2a4e1ad217f';
const payment = 'c5bedf93-d5a9-597b-83b4-dd0597ac2c92';
const procurement = 'b42f9151-623d-5450-b4a0-8d9713d923bf';
const fixture = async () =>
  structuredClone((await fullLifecycleIndex()).document);

describe('context delivery', () => {
  it('publishes HAL-FORMS through the aggregate and ready context contracts', async () => {
    const { aggregate, contexts } = await planSelectedContexts(
      await fixture(),
      'hal-forms',
    );
    for (const context of contexts) {
      expect(context.status).toBe('ready');
      expect(context.contract?.components.schemas).toHaveProperty(
        'HALFormsTemplates',
      );
    }
    expect(
      aggregate.paths['/payment-requests/{paymentRequestId}']?.get?.responses?.[
        '200'
      ]?.content,
    ).toHaveProperty(['application/prs.hal-forms+json']);
  });

  it('keeps global API addresses and removes only blocked contexts from the aggregate', async () => {
    const model = await fixture();
    const complete = await planSelectedContexts(model);
    expect(
      complete.contexts.map(({ contextId, status, issues }) => [
        contextId,
        status,
        issues,
      ]),
    ).toEqual([
      [sourcing, 'ready', []],
      [procurement, 'ready', []],
      [payment, 'ready', []],
      [catalog, 'ready', []],
    ]);
    const rule = model.rules.find(
      ({ contextRef }) => contextRef === procurement,
    )!;
    const expression = rule.expression;
    rule.expression = '(';
    const partial = await planSelectedContexts(model);
    expect(
      partial.contexts.find(({ contextId }) => contextId === procurement),
    ).toMatchObject({
      status: 'blocked',
      issues: [{ code: 'cel.syntaxError' }],
    });
    expect(partial.aggregate.paths['/product-procurements']).toBeUndefined();
    expect(partial.aggregate.paths['/products/{productId}']).toEqual(
      complete.aggregate.paths['/products/{productId}'],
    );
    expect(partial.aggregate.paths['/product-inquiries']).toBeDefined();
    rule.expression = expression;
    expect((await planSelectedContexts(model)).aggregate).toEqual(
      complete.aggregate,
    );
  });

  it('isolates an empty rule expression but rejects ambiguous global model IDs', async () => {
    const model = await fixture();
    const rule = model.rules.find(
      ({ contextRef }) => contextRef === procurement,
    )!;
    rule.expression = '';
    const plan = await planSelectedContexts(model);
    expect(
      plan.contexts.find(({ contextId }) => contextId === procurement),
    ).toMatchObject({
      status: 'blocked',
      issues: expect.arrayContaining([
        expect.objectContaining({
          targetRef: rule.id,
          location: expect.stringMatching(/expression$/),
        }),
      ]),
    });
    expect(
      plan.contexts.find(({ contextId }) => contextId === catalog)?.status,
    ).toBe('ready');
    model.entities.push(structuredClone(model.entities[0]!));
    await expect(planSelectedContexts(model)).rejects.toThrow(
      'duplicate model IDs',
    );
  });

  it('attributes unresolved relationship targets to the known endpoint and leaves unrelated contexts alone', async () => {
    const model = await fixture();
    const refs = new Set(
      model.entities
        .filter(
          (entity) =>
            entity.category !== 'context' && entity.contextRef === payment,
        )
        .map(({ id }) => id),
    );
    const edge = model.relationships.find(
      ({ sourceRef, targetRef, kind }) =>
        refs.has(sourceRef) && refs.has(targetRef) && kind === 'references',
    )!;
    edge.targetRef = 'evidence.missing';
    const plan = await planSelectedContexts(model);
    expect(
      plan.contexts.find(({ contextId }) => contextId === payment),
    ).toMatchObject({
      status: 'blocked',
      issues: expect.arrayContaining([
        expect.objectContaining({ targetRef: edge.id }),
      ]),
    });
    expect(
      plan.contexts.find(({ contextId }) => contextId === procurement),
    ).toMatchObject({
      status: 'blocked',
      issues: expect.arrayContaining([
        expect.objectContaining({ code: 'API_DEPENDENCY_BLOCKED' }),
      ]),
    });
    expect(
      plan.contexts.find(({ contextId }) => contextId === catalog)?.status,
    ).toBe('ready');
  });
});

it('publishes anchored business routes when the domain contract is blocked', async () => {
  const model = await fixture();
  const channel = model.entities.find(({ id }) => id === sourcing)!;
  const product = model.entities.find(({ key }) => key === 'thing.product')!;
  const inquiry = model.entities.find(
    (entity) =>
      entity.category === 'evidence' &&
      entity.kind === 'rfp' &&
      entity.contextRef === channel.id,
  );
  const domain = model.entities.find(({ id }) => id === catalog);
  if (
    inquiry?.category !== 'evidence' ||
    domain?.category !== 'context' ||
    product.category !== 'participant'
  )
    throw new Error('Missing inquiry or domain');
  inquiry.anchorRef = product.id;
  product.attributes?.push({
    name: 'id',
    label: '商品实例',
    valueType: 'id',
    required: true,
    keyData: true,
    meaning: '商品实例标识',
  });
  model.stories.push({
    type: 'story',
    kind: 'primary',
    id: 'catalog-seed',
    title: '已知商品',
    fixtures: [
      {
        id: 'product',
        workObjectRef: product.id,
        values: { id: 'product-1', product_code: 'P-1', name: '样品' },
      },
    ],
    steps: [
      {
        id: 'inquiry',
        sequence: 1,
        workObjectRef: inquiry.id,
        actorRef: inquiry.responsibleRoleRef!,
        activity: '询价',
        basedOn: ['product'],
        asOf: '2026-04-01T08:00:00Z',
        values: {
          quantity: 1,
          started_at: '2026-04-01T08:00:00Z',
          expired_at: '2026-04-02T08:00:00Z',
        },
      },
    ],
  });
  const productRead = `route.read.${product.id}`;
  expect(
    computeLockedRouteIds(model, buildDeliveryRoutes(model)).has(productRead),
  ).toBe(true);
  domain.rootRefs = [product.id, '3be815af-fdec-41a3-b099-710c80ba6471'];
  const plan = await planSelectedContexts(model);
  expect(
    plan.contexts.find(({ contextId }) => contextId === catalog),
  ).toMatchObject({
    status: 'blocked',
    issues: expect.arrayContaining([
      expect.objectContaining({ code: 'FM_INVALID' }),
    ]),
  });
  expect(
    plan.contexts.find(({ contextId }) => contextId === sourcing)?.status,
  ).toBe('ready');
  expect(
    plan.contexts.find(({ contextId }) => contextId === procurement)?.status,
  ).toBe('ready');
  expect(plan.aggregate.paths['/products/{productId}']).toBeUndefined();
  expect(
    plan.aggregate.paths['/products/{productId}/product-inquiries']?.post,
  ).toBeDefined();
  expect(plan.warnings).toContainEqual(
    expect.objectContaining({
      code: 'API_DOMAIN_SUPPORT_UNAVAILABLE',
      targetRef: sourcing,
      relatedRefs: [catalog],
    }),
  );
});
