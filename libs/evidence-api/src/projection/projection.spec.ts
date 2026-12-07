import { readModelRoot } from '@evidence-poc/evidence-model-io';
import { fullLifecycle, fullLifecycleIndex } from '../testing/fixtures.js';
import {
  buildSelectedDelivery,
  buildSelectedProjection,
} from '../testing/selectedRoutes.js';
import { splitOpenApiContract } from '../openapi/splitContract.js';
import { releaseFilesOf } from '../publish/releaseFiles.js';
import { validateProjection } from '../testing/validateProjection.js';
import { loadModelFromDocument } from '../model/modelIndex.js';
import {
  procurementEvolution,
  addFulfillmentBranches,
} from '../testing/procurement.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
describe('model-driven snapshots', () => {
  it('projects new model branches while keeping existing generated routes', async () => {
    const before = procurementEvolution()[2]!;
    const after = addFulfillmentBranches(before);
    const baseline = buildSelectedDelivery(before);
    const current = buildSelectedDelivery(after);
    expect(
      current.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(current.routes).toHaveLength(baseline.routes.length + 8);
    const routeId = 'route.confirm.462c8452-5d3d-53b2-a9a6-e4450c3c83f1';
    const route = current.routes.find(({ id }) => id === routeId)!;
    expect(route).toEqual(baseline.routes.find(({ id }) => id === routeId));
    expect(current.openapi.paths[route.path]?.post).toMatchObject({
      summary: route.summary,
    });
    const files = splitOpenApiContract(current.openapi).files;
    await assertOpenApiContract(files);
    expect(validateProjection(current)).toEqual([]);
  });
  it('uses the same contract for memory, indexed projection and delivery exports', async () => {
    const { document } = await readModelRoot(fullLifecycle().modelRoot);
    const memory = buildSelectedDelivery(document);
    const projected = buildSelectedProjection({
      index: loadModelFromDocument(document).index!,
    }).projection;
    expect(memory).toEqual(projected);
    expect(memory.schemaVersion).toBe('14.0');
    expect(memory.mode).toBe('draft');
    expect(memory.routes.length).toBeGreaterThan(0);
    expect(
      memory.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(memory.digests.checkReport).toBeUndefined();
    expect(validateProjection(memory)).toEqual([]);
    expect(
      validateProjection({ ...memory, schemaVersion: '13.0' }),
    ).not.toEqual([]);
    expect(
      validateProjection({
        ...memory,
        routes: [
          { ...memory.routes[0], purpose: 'register' },
          ...memory.routes.slice(1),
        ],
      }),
    ).not.toEqual([]);
    expect(validateProjection({ ...memory, journeys: [] })).not.toEqual([]);
    const outputs = releaseFilesOf(memory);
    const openapi = outputs.find(({ path }) => path === 'openapi.json')!;
    expect(Object.keys(JSON.parse(openapi.content).paths)).toEqual(
      Object.keys(memory.openapi.paths).sort(),
    );
    await assertOpenApiContract(splitOpenApiContract(memory.openapi).files);
    expect(releaseFilesOf(projected)).toEqual(outputs);
  });

  it('switches formats without changing route, service, or navigation semantics', async () => {
    const index = await fullLifecycleIndex();
    const hal = buildSelectedProjection({ index }).projection;
    const forms = buildSelectedProjection({
      index,
      hypermediaFormat: 'hal-forms',
    }).projection;
    expect(hal.hypermediaFormat).toBe('hal');
    expect(forms.hypermediaFormat).toBe('hal-forms');
    for (const key of [
      'routes',
      'contexts',
      'links',
      'hypermedia',
      'affordances',
      'network',
    ] as const)
      expect(forms[key]).toEqual(hal[key]);
    expect(validateProjection(forms)).toEqual([]);
    expect(
      validateProjection({
        ...hal,
        hypermedia: [{ ...hal.hypermedia[0], method: 'GET' }],
      }),
    ).not.toEqual([]);
  });

  it('reports static errors instead of inventing passing validation evidence', async () => {
    const { document } = await readModelRoot(fullLifecycle().modelRoot);
    const broken = {
      ...document,
      entities: [...document.entities, document.entities[0]!],
    };
    expect(buildSelectedDelivery(broken).diagnostics).toContainEqual(
      expect.objectContaining({ code: 'FM_INVALID', severity: 'error' }),
    );
  });
});
