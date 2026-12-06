import { readModelRoot } from '@evidence-poc/evidence-model-io';
import { fullLifecycle, fullLifecycleIndex } from '../testing/fixtures.js';
import {
  buildSelectedDelivery,
  buildSelectedProjection,
} from '../testing/selectedRoutes.js';
import { renderOutputs } from '../publish/manifestRenderer.js';
import { validateProjection } from '../model/designOverlay.js';
import { digestBytes, loadModelFromDocument } from '../model/modelIndex.js';
import {
  procurementEvolution,
  addFulfillmentBranches,
} from '../testing/procurement.js';
import { contractProblems } from '../testing/openapi.js';
describe('model-driven snapshots', () => {
  it('keeps local overrides stable while new model branches flow through every exported contract', () => {
    const before = procurementEvolution()[2]!;
    const after = addFulfillmentBranches(before);
    const design = {
      routes: [
        {
          id: 'route.confirm.462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          path: '/payments/{contractId}/receipt',
          summary: 'Payment receipt',
        },
      ],
    };
    const project = (document: typeof before) =>
      buildSelectedProjection({
        index: loadModelFromDocument(document).index!,
        design,
      }).projection;
    const baseline = project(before);
    const current = project(after);
    expect(
      current.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(current.routes).toHaveLength(baseline.routes.length + 8);
    const routeId = design.routes[0]!.id;
    expect(current.routes.find((route) => route.id === routeId)).toEqual(
      baseline.routes.find((route) => route.id === routeId),
    );
    expect(
      current.openapi.paths['/payments/{contractId}/receipt']!['post'],
    ).toMatchObject({ summary: 'Payment receipt' });
    const files = renderOutputs(current);
    const exported = JSON.parse(files['projection.json']!);
    expect(exported).toEqual(JSON.parse(JSON.stringify(current)));
    expect(contractProblems(current.openapi)).toEqual([]);
    expect(validateProjection(exported)).toEqual([]);
    const journey = current.journeys.find((step) => step.routeId === routeId)!;
    expect(journey.path).toBe('/payments/{contractId}/receipt');
    expect(journey.nextPossibleSteps).toHaveLength(2);
    expect(JSON.parse(files['http-journeys.json']!).journeys).toContainEqual(
      journey,
    );
  });
  it('uses the same contract for memory, indexed projection and delivery exports', async () => {
    const { document } = await readModelRoot(fullLifecycle().modelRoot);
    const memory = buildSelectedDelivery(document);
    const projected = buildSelectedProjection({
      index: loadModelFromDocument(document).index!,
    }).projection;
    expect(memory).toEqual(projected);
    expect(memory.schemaVersion).toBe('13.0');
    expect(memory.mode).toBe('draft');
    expect(memory.routes.length).toBeGreaterThan(0);
    expect(memory.journeys.length).toBeGreaterThan(0);
    expect(
      memory.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(memory.digests.checkReport).toBeUndefined();
    expect(validateProjection(memory)).toEqual([]);
    expect(
      validateProjection({ ...memory, schemaVersion: '11.0' }),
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
    const outputs = renderOutputs(memory);
    expect(JSON.parse(outputs['openapi.json']!)).toEqual(memory.openapi);
    const manifest = JSON.parse(outputs['manifest.json']!);
    expect(manifest.inputs).toEqual(memory.digests);
    for (const [name, content] of Object.entries(outputs)) {
      if (name === 'manifest.json') continue;
      expect(manifest.outputs[name]).toEqual({
        sha256: digestBytes(content),
        bytes: Buffer.byteLength(content),
      });
    }
    expect(renderOutputs(projected)).toEqual(outputs);
  });

  it('switches formats without changing route, service, link, or journey semantics', async () => {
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
      'journeys',
    ] as const)
      expect(forms[key]).toEqual(hal[key]);
    expect(validateProjection(forms)).toEqual([]);
    expect(
      validateProjection({
        ...hal,
        hypermedia: [{ ...hal.hypermedia[0], method: 'GET' }],
      }),
    ).not.toEqual([]);
    const overridden = buildSelectedProjection({
      index,
      hypermediaFormat: 'hal-forms',
      design: { hypermediaFormat: 'hal' },
    });
    expect(
      overridden.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(overridden.projection.openapi).toEqual(hal.openapi);
  });

  it('updates one route without losing other generated routes or changing the model', async () => {
    const index = await fullLifecycleIndex();
    const original = JSON.stringify(index.document);
    const baseline = buildSelectedProjection({ index }).projection;
    const route = baseline.routes.find((item) => item.method === 'POST')!;
    const next = buildSelectedProjection({
      index,
      design: {
        routes: [
          {
            id: route.id,
            path: `/custom${route.path}`,
            summary: 'Custom summary',
          },
        ],
      },
    });
    expect(
      next.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(next.projection.routes).toHaveLength(baseline.routes.length);
    expect(
      next.projection.routes.find((item) => item.id === route.id),
    ).toMatchObject({
      path: `/custom${route.path}`,
      summary: 'Custom summary',
    });
    expect(
      next.projection.openapi.paths[`/custom${route.path}`]?.['post'],
    ).toMatchObject({ summary: 'Custom summary' });
    expect(
      next.projection.routes.filter((item) => item.id !== route.id),
    ).toEqual(baseline.routes.filter((item) => item.id !== route.id));
    expect(JSON.stringify(index.document)).toBe(original);
  });

  it('rejects dangling overrides, altered identity parameters and collisions', async () => {
    const index = await fullLifecycleIndex();
    const routes = buildSelectedProjection({ index }).projection.routes.filter(
      (route) => route.method === 'POST',
    );
    const a = routes[0]!;
    const b = routes.find(
      (route) =>
        route.path !== a.path &&
        route.path.match(/\{/g)?.length === a.path.match(/\{/g)?.length,
    )!;
    expect(
      buildSelectedProjection({
        index,
        design: { routes: [{ id: 'missing' }] },
      }).diagnostics,
    ).toContainEqual(expect.objectContaining({ code: 'API_ROUTE_NOT_FOUND' }));
    const withParams = buildSelectedProjection({
      index,
    }).projection.routes.find((route) => route.path.includes('{'))!;
    expect(
      buildSelectedProjection({
        index,
        design: { routes: [{ id: withParams.id, path: '/without-identity' }] },
      }).diagnostics,
    ).toContainEqual(expect.objectContaining({ code: 'API_PATH_INVALID' }));
    const collision = buildSelectedProjection({
      index,
      design: { routes: [{ id: b.id, path: a.path }] },
    });
    expect(collision.diagnostics).toContainEqual(
      expect.objectContaining({ code: 'API_ROUTE_COLLISION' }),
    );
  });

  it('allows explicit journey overrides and validates their references', async () => {
    const index = await fullLifecycleIndex();
    const route = buildSelectedProjection({ index }).projection.routes.find(
      (item) => item.purpose === 'sign',
    )!;
    const next = buildSelectedProjection({
      index,
      design: {
        journeys: [
          {
            id: 'start',
            roleRef: route.allowedPartyRoleRefs[0],
            routeId: route.id,
          },
        ],
      },
    });
    expect(
      next.diagnostics.filter(({ severity }) => severity === 'error'),
    ).toEqual([]);
    expect(next.projection.journeys).toEqual([
      {
        id: 'start',
        roleRef: route.allowedPartyRoleRefs[0],
        routeId: route.id,
        path: route.path,
        method: route.method,
        purpose: route.purpose,
        nextPossibleSteps: [],
      },
    ]);
    const broken = buildSelectedProjection({
      index,
      design: {
        journeys: [
          {
            id: 'start',
            roleRef: route.allowedPartyRoleRefs[0],
            routeId: route.id,
            nextPossibleSteps: ['missing'],
          },
        ],
      },
    });
    expect(broken.diagnostics).toContainEqual(
      expect.objectContaining({ code: 'API_JOURNEY_STEP_NOT_FOUND' }),
    );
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
