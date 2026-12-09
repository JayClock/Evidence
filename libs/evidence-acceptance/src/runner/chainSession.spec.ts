import { describe, expect, it } from 'vitest';
import { buildDelivery, buildDeliveryRoutes } from '@evidence/api';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { startChainSession } from './chainSession.js';
import { modelDailyDeadlines } from '../../tests/support/dailyDeadlines.js';

describe.each(['hal', 'hal-forms'] as const)('chain session (%s)', (format) => {
  it('walks real affordances, isolates a negative case and resets captures', async () => {
    const model = createAcceptanceModel();
    modelDailyDeadlines(model);
    const delivery = buildDelivery(model, format, {
      schemaVersion: '1.0',
      selectedOptionalRouteIds: buildDeliveryRoutes(model).map(({ id }) => id),
    });
    const { routes, openapi } = delivery;
    const projection = projectAcceptanceTests(
      model,
      routes,
      undefined,
      openapi,
      { delivery },
    );
    const flow = projection.flows.find(({ origin }) => origin === 'authored')!;
    const session = await startChainSession(
      projection,
      {
        ...delivery,
        model,
        document: openapi,
        contextIds: [...new Set(routes.map(({ contextRef }) => contextRef))],
      },
      flow.id,
      { mode: 'stub' },
      new AbortController().signal,
    );
    try {
      const [first, second] = session.snapshot().steps;
      expect(first!.url).toBeDefined();
      expect(second!.url).toBeUndefined();
      await expect(session.invoke({ stepRef: second!.ref })).rejects.toThrow(
        'navigation',
      );
      await expect(
        session.invoke({ stepRef: first!.ref, roleRef: 'outside-contract' }),
      ).rejects.toThrow('Role');
      for (const { ref } of flow.steps) {
        expect(
          session.snapshot().steps.find((step) => step.ref === ref)?.url,
          JSON.stringify(session.snapshot().steps),
        ).toBeDefined();
        const { receipt } = await session.invoke({ stepRef: ref });
        expect(receipt, JSON.stringify(receipt)).toMatchObject({
          passed: true,
        });
      }
      const defense = projection.flows.find(
        ({ derivation }) =>
          derivation?.rule === 'auth.forbidden_role' &&
          derivation.sourceFlowId === flow.id,
      )!;
      const before = session.snapshot().steps;
      const { receipt, snapshot } = await session.invoke({
        stepRef: defense.derivation!.sourceStepRef,
        caseId: defense.id,
      });
      expect(receipt, JSON.stringify(receipt)).toMatchObject({
        passed: true,
        status: 403,
      });
      expect(snapshot.steps).toEqual(before);
      const files = await session.exportSuite('arazzo');
      const arazzo = JSON.parse(files['chain.arazzo.json']!);
      expect(arazzo).toMatchObject({
        arazzo: '1.1.0',
        sourceDescriptions: [{ name: 'api', url: './openapi.json' }],
      });
      expect(arazzo.workflows[0].steps[1]).toMatchObject({
        'x-evidence-navigation': { fromStepId: 'step-1' },
        parameters: expect.arrayContaining([
          {
            name: 'contractId',
            in: 'path',
            value: expect.stringMatching(/^\$steps\.step-1\.outputs\./),
          },
        ]),
      });
      expect(JSON.parse(files['openapi.json']!).openapi).toMatch(/^3\.1\./);
      expect(
        Object.keys(await session.exportSuite('bruno')).some(
          (path) => path.endsWith('.bru') && path.includes('/'),
        ),
      ).toBe(true);
      expect((await session.reset()).steps[1]!.url).toBeUndefined();
      expect(session.snapshot().caseReceipts).toEqual({});
    } finally {
      await session.close();
    }
  });
});
