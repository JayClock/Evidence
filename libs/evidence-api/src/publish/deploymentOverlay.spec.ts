import { releaseFilesOf } from './releaseFiles.js';
import { describe, expect, it } from 'vitest';
import { fullLifecycleIndex } from '../testing/fixtures.js';
import { buildSelectedDelivery } from '../testing/selectedRoutes.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
import {
  deploymentFilesOf,
  parseDeploymentOverlay,
  projectDeployment,
  type DeploymentOverlay,
} from './deploymentOverlay.js';
import type { DeliveryContract } from '../projection/modelDelivery.js';

const document = (await fullLifecycleIndex()).document;
const snapshot = buildSelectedDelivery(document, 'hal-forms');
const signing = snapshot.routes.find((route) =>
  route.id.startsWith('route.sign-from-'),
)!;
const allContexts = snapshot.contexts.map((context) => context.id);
const overlay = (
  units: DeploymentOverlay['units'],
  defaultUnit?: string,
): DeploymentOverlay => ({ schemaVersion: '1.0', units, defaultUnit });
const project = (config: DeploymentOverlay) =>
  Object.fromEntries(
    deploymentFilesOf(
      snapshot,
      projectDeployment(snapshot, document, config),
    ).map((file) => [file.path, JSON.parse(file.content)]),
  );

describe('deployment overlay', () => {
  it('merges contexts, extracts a signing operation, and keeps its URI, schemas and navigation intact', async () => {
    const config = overlay([
      { id: 'core', includeContexts: allContexts },
      { id: 'signing', includeRoutes: [signing.id] },
    ]);
    const files = project(config);
    const topology = files['deployments/deployment-topology.json'];
    expect(topology.links).toEqual([
      expect.objectContaining({
        from: 'core',
        to: 'signing',
        kind: 'signs',
        viaRef: signing.entityRef,
      }),
      expect.objectContaining({ from: 'signing', to: 'core', kind: 'subject' }),
    ]);
    const seen = new Set<string>();
    for (const { id, routes } of topology.units) {
      const contract = files[
        `deployments/${id}/openapi.json`
      ] as DeliveryContract;
      await assertOpenApiContract(contract);
      for (const [name, schema] of Object.entries(contract.components.schemas))
        expect(schema).toEqual(snapshot.openapi.components.schemas[name]);
      for (const routeId of routes) {
        expect(seen.has(routeId)).toBe(false);
        seen.add(routeId);
        const route = snapshot.routes.find((route) => route.id === routeId)!;
        const method = route.method === 'GET' ? 'get' : 'post';
        expect(contract.paths[route.path]?.[method]).toEqual(
          snapshot.openapi.paths[route.path]![method],
        );
      }
    }
    expect(seen).toEqual(new Set(snapshot.routes.map((route) => route.id)));
    expect(
      Object.keys(files['deployments/signing/openapi.json'].paths),
    ).toEqual([signing.path]);
    expect(
      project(overlay([{ id: 'all' }], 'all'))[
        'deployments/deployment-topology.json'
      ].links,
    ).toEqual([]);
  });

  it('publishes the optional deployment files with the release contracts', () => {
    const config = overlay([{ id: 'one' }], 'one');
    const files = releaseFilesOf(snapshot, {
      model: document,
      overlay: config,
    });
    const deployment = projectDeployment(snapshot, document, config);
    expect(files).toEqual(releaseFilesOf(snapshot, deployment));
    expect(files).toEqual(
      expect.arrayContaining(deploymentFilesOf(snapshot, deployment)),
    );
  });

  it('can deploy a confirmation detail with its callback and leave the contract root in core', () => {
    const callback = snapshot.routes.find(
      ({ entityKey, method }) =>
        entityKey === 'confirmation.payment' && method === 'POST',
    )!;
    const files = project(
      overlay(
        [
          { id: 'core' },
          {
            id: 'callback',
            includeRoutes: [callback.id, `route.read.${callback.entityRef}`],
          },
        ],
        'core',
      ),
    );
    const callbackPaths = files['deployments/callback/openapi.json'].paths;
    const corePaths = files['deployments/core/openapi.json'].paths;
    expect(callbackPaths).toEqual({
      [callback.path]: expect.objectContaining({ post: expect.any(Object) }),
      '/payment-confirmations/{paymentConfirmationId}': expect.objectContaining(
        { get: expect.any(Object) },
      ),
    });
    expect(corePaths['/product-procurements/{contractId}']).toHaveProperty(
      'get',
    );
    expect(corePaths).not.toHaveProperty([
      '/payment-confirmations/{paymentConfirmationId}',
    ]);
  });

  it.each([
    [
      overlay([{ id: 'only', includeRoutes: [signing.id] }]),
      'DEPLOYMENT_ROUTE_UNASSIGNED',
    ],
    [
      overlay(
        [
          { id: 'a', includeRoutes: [signing.id] },
          { id: 'b', includeRoutes: [signing.id] },
        ],
        'a',
      ),
      'DEPLOYMENT_ROUTE_CONFLICT',
    ],
    [
      overlay([
        { id: 'a', includeContexts: allContexts },
        { id: 'b', includeContexts: [signing.contextRef] },
      ]),
      'DEPLOYMENT_ROUTE_CONFLICT',
    ],
    [
      overlay([{ id: 'a', includeRoutes: ['missing'] }], 'a'),
      'DEPLOYMENT_TARGET_NOT_FOUND',
    ],
    [
      overlay([{ id: 'a', includeContexts: ['missing'] }], 'a'),
      'DEPLOYMENT_TARGET_NOT_FOUND',
    ],
    [overlay([{ id: 'a' }], 'missing'), 'DEPLOYMENT_TARGET_NOT_FOUND'],
    [overlay([{ id: 'a' }, { id: 'a' }], 'a'), 'DEPLOYMENT_OVERLAY_INVALID'],
  ] as const)('rejects %j with %s', (config, code) =>
    expect(() => project(config)).toThrow(code),
  );

  it.each(['../outside', 'con', 'deployment-topology.json'])(
    'rejects unsafe unit directory %s',
    (id) =>
      expect(() => parseDeploymentOverlay(overlay([{ id }]))).toThrow(
        'DEPLOYMENT_OVERLAY_INVALID',
      ),
  );
});
