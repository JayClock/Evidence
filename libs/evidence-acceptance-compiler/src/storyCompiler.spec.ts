import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { readModelDirectory } from '@evidence/model-io';
import { buildDelivery } from '@evidence/api';
import { projectAcceptanceTests } from './projectSuite.js';

it('reads domain fixtures before the first business write and retains seed data for offline runs', async () => {
  const { document } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../examples/multi-channel-retail/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  const { routes, openapi } = buildDelivery(document);
  const suite = projectAcceptanceTests(document, routes, undefined, openapi, {
    includeDerivedNegative: false,
  });
  expect(suite.networkCoverage.domainRead?.covered).toBeGreaterThan(0);
  for (const flow of suite.flows.filter((flow) => flow.origin === 'authored')) {
    const seeds = flow.domainSeeds.filter((seed) => seed.path);
    expect(flow.steps.slice(0, seeds.length).map((step) => step.ref)).toEqual(
      seeds.map((seed) => seed.ref),
    );
    for (const [index, seed] of seeds.entries()) {
      const step = flow.steps[index]!;
      expect(step).toMatchObject({
        stepKind: 'domain_read',
        navigation: { kind: 'entry', path: seed.path },
        status: 200,
        responseSchemaRef: step.route.entityKey,
      });
      expect(step.omitAuth).toBe(
        step.route.requiresAuth === false ? true : undefined,
      );
      if (seed.values.id)
        expect(Object.values(step.captures)).toContain('$.id');
    }
  }
});
