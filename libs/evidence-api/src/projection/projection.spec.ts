import { readModelRoot } from '@evidence/model-io';
import { fullLifecycle, fullLifecycleIndex } from '../testing/fixtures.js';
import {
  buildSelectedDelivery,
  buildSelectedProjection,
  selectAllRoutes,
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
import { buildDelivery, buildDeliveryWithExamples } from './projector.js';
import type { DeliveryExample } from './routes.js';
import { createAcceptanceModel } from '../testing/acceptance.js';

it.each(['manifest', 'entity', 'relationship'] as const)(
  'publishes identical files from an indexed model after a caller edits a %s',
  (part) => {
    const model = procurementEvolution()[2]!;
    const index = loadModelFromDocument(model).index!;
    const expected = releaseFilesOf(
      buildSelectedProjection({ index }).projection,
    );
    if (part === 'manifest') model.manifest.name += ' changed';
    if (part === 'entity') model.entities[0]!.label += ' changed';
    if (part === 'relationship') model.relationships[0]!.label += ' changed';
    const next = loadModelFromDocument(model).index!;
    expect(next.modelDigest).not.toBe(index.modelDigest);
    expect(
      releaseFilesOf(buildSelectedProjection({ index }).projection),
    ).toEqual(expected);
  },
);

describe('model-driven snapshots', () => {
  it.each(['keep', 'omit', 'replace'] as const)(
    'publishes the independently projected contract when a rehearsal chooses to %s examples',
    (mode) => {
      const model = createAcceptanceModel();
      const selection = selectAllRoutes(model);
      const includeExample = (example: DeliveryExample) =>
        mode === 'replace'
          ? { ...example, label: `${example.label} (compiled)` }
          : mode === 'keep';
      const expected = buildDelivery(
        model,
        selection,
        undefined,
        includeExample,
      );
      const { delivery } = buildDeliveryWithExamples(
        model,
        { selection },
        (preview) => {
          expect(
            preview.routes.every(({ examples }) => examples.length === 0),
          ).toBe(true);
          preview.openapi.info.title = 'changed in rehearsal';
          preview.routes[0]!.summary = 'changed in rehearsal';
          return { value: null, includeExample };
        },
      );
      expect(delivery).toEqual(expected);
      expect(releaseFilesOf(delivery)).toEqual(releaseFilesOf(expected));
    },
  );

  it('projects new model branches while keeping existing generated routes', async () => {
    const before = procurementEvolution()[2]!;
    const after = addFulfillmentBranches(before);
    const baseline = buildSelectedDelivery(before);
    const current = buildSelectedDelivery(after);
    expect(
      current.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(current.routes).toHaveLength(baseline.routes.length + 12);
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
    expect(memory.mode).toBe('draft');
    expect(memory.routes.length).toBeGreaterThan(0);
    expect(
      memory.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(memory.digests.checkReport).toBeUndefined();
    expect(validateProjection(memory)).toEqual([]);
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

  it('rejects invalid navigation link metadata', async () => {
    const index = await fullLifecycleIndex();
    const hal = buildSelectedProjection({ index }).projection;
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
