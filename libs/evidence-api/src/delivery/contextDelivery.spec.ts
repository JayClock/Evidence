import { selectAllRoutes } from '../testing/selectedRoutes.js';
import type { HypermediaFormat } from '../http/hypermedia.js';
import { describe, expect, it } from 'vitest';
import { fullLifecycleIndex } from '../testing/fixtures.js';
import { planContextDelivery } from './contextDelivery.js';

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
  it('publishes HAL-FORMS through the gateway and ready context contracts', async () => {
    const { gateway, contexts } = await planSelectedContexts(
      await fixture(),
      'hal-forms',
    );
    expect(gateway['x-evidence-hypermedia-format']).toBe('hal-forms');
    for (const context of contexts) {
      expect(context.status).toBe('ready');
      expect(context.contract?.['x-evidence-hypermedia-format']).toBe(
        'hal-forms',
      );
    }
    expect(
      gateway.paths['/product-procurements/{contractId}/payment']?.get
        ?.responses?.['200']?.content,
    ).toHaveProperty(['application/prs.hal-forms+json']);
  });

  it('keeps global API addresses and removes only blocked contexts from the gateway', async () => {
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
    expect(partial.gateway['x-evidence-delivery-state']).toBe('partial');
    expect(partial.gateway['x-evidence-excluded-contexts']).toContain(
      procurement,
    );
    expect(partial.gateway.paths['/product-procurements']).toBeUndefined();
    expect(partial.gateway.paths['/products/{productId}']).toEqual(
      complete.gateway.paths['/products/{productId}'],
    );
    expect(partial.gateway.paths['/product-inquiries']).toBeDefined();
    rule.expression = expression;
    expect((await planSelectedContexts(model)).gateway).toEqual(
      complete.gateway,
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
