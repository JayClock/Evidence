import { executeOperator } from '@evidence-poc/evidence-model-core';
import { validateProjection } from '../loader/apiLoader.js';
import { buildDelivery } from '../projector.js';
import { operationFor } from '../testing/contract.js';
import { procurementEvolution } from '../testing/procurement.js';
import { EVIDENCE_CURIE, halLinksFor, halTemplatesFor } from './hypermedia.js';
import { resolveRuntimeHypermedia } from './runtimeLinks.js';

const modeledBranches = () => {
  let model = procurementEvolution()[3]!;
  model.relationships.find(
    (edge) =>
      edge.sourceRef === 'request.delivery' &&
      edge.targetRef === 'contract.agreement',
  )!.sourceCardinality = { min: 0, max: 'many' };
  for (const [original, name] of [
    ['delivery', 'refund'],
    ['refund', 'penalty'],
  ]) {
    model = structuredClone(
      executeOperator(
        model,
        {
          operator: 'record_breach_outcome',
          input: {
            requestRef: `request.${original}`,
            condition: '未按约完成',
            outcome: {
              kind: 'compensation_pair',
              request: {
                id: `request.${name}`,
                name,
                label: name === 'refund' ? '退款' : '违约金',
                responsibleRoleRef: 'role.buyer',
              },
              confirmation: {
                id: `confirmation.${name}`,
                name,
                label: name === 'refund' ? '退款' : '违约金',
                responsibleRoleRef: 'role.seller',
              },
            },
          },
        },
        { source: 'ui' },
      ).document,
    );
  }
  model = structuredClone(
    executeOperator(
      model,
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: 'request.penalty',
          condition: '赔付未到账，移交法务',
          outcome: {
            kind: 'terminal_escalation',
            remedyKind: 'arbitration',
            handoff: {
              id: 'evidence.handoff',
              name: 'Legal Referral',
              label: '移交法务',
              responsibleRoleRef: 'role.buyer',
            },
          },
        },
      },
      { source: 'ui' },
    ).document,
  );
  return buildDelivery(model);
};

it('projects each confirmed branch once and records legal hand-off rather than filing a case', () => {
  const snapshot = modeledBranches();
  const { routes, affordances } = snapshot;
  const branchFor = (ref: string) =>
    routes.find((route) => route.breachBranch?.breachedRequestRef === ref)!;
  const refund = branchFor('request.delivery');
  expect(refund.purpose).toBe('compensate');
  expect(refund.path).toContain('/compensations/');
  expect(refund.parameterEntityRefs).toHaveProperty(
    'deliveryId',
    'request.delivery',
  );
  expect(
    routes.filter(
      ({ entityRef, method }) =>
        entityRef === 'request.refund' && method === 'POST',
    ),
  ).toEqual([refund]);
  const penalty = branchFor('request.refund');
  const escalation = branchFor('request.penalty');
  for (const id of [refund.id, penalty.id, 'route.confirm.confirmation.refund'])
    expect(operationFor(snapshot, id)).toMatchObject({
      tags: ['flow:breach_compensation'],
    });
  expect(operationFor(snapshot, 'route.read.request.refund')).toMatchObject({
    tags: ['flow:queries'],
  });
  expect(snapshot.openapi['x-tagGroups']).toContainEqual({
    name: '异常处置流（Exception & Remedy Flow）',
    tags: ['flow:breach_compensation', 'flow:escalation'],
  });
  expect(penalty.path.startsWith(refund.itemPath)).toBe(true);
  expect(escalation).toMatchObject({
    purpose: 'escalate',
    serviceId: refund.serviceId,
    entityRef: 'evidence.handoff',
  });
  expect(escalation.path).toContain('/handoffs/');
  expect(escalation.path).not.toContain('/arbitration');
  expect(operationFor(snapshot, escalation.id)).toMatchObject({
    tags: ['flow:escalation'],
    'x-evidence-breach-branch': {
      kind: 'escalation',
      remedyKind: 'arbitration',
    },
    'x-evidence-allowed-party-roles': ['role.buyer'],
  });
  expect(
    affordances.filter(({ breachBranch }) => breachBranch !== undefined),
  ).toHaveLength(3);
  expect(
    affordances.some(
      ({ breachBranch, targetRouteId }) =>
        !breachBranch && targetRouteId === refund.id,
    ),
  ).toBe(false);
  const deliveryStep = snapshot.journeys.find(
    ({ routeId }) => routeId === 'route.request.request.delivery',
  )!;
  expect(deliveryStep.nextPossibleSteps).toContain(
    `step.${refund.id}.role.buyer`,
  );
  expect(validateProjection(snapshot)).toEqual([]);
});

it('publishes conditional templates but exposes only bound branches the owner declares available', () => {
  const snapshot = modeledBranches();
  const source = 'route.read.request.delivery';
  const candidates = snapshot.affordances.filter(
    ({ sourceRouteId }) => sourceRouteId === source,
  );
  const branch = candidates.find(
    ({ breachBranch }) => breachBranch !== undefined,
  )!;
  expect(halLinksFor([], candidates, source)).not.toHaveProperty([branch.rel]);
  expect(
    Object.keys(
      halLinksFor([], candidates, source, {
        includeConditionalTemplates: true,
      }),
    ),
  ).toContain(branch.rel);
  expect(halTemplatesFor(candidates, source)).not.toHaveProperty(
    branch.templateKey,
  );
  expect(
    halTemplatesFor(candidates, source, true)[branch.templateKey],
  ).toMatchObject({ target: branch.target, method: 'POST' });
  const parameters = Object.fromEntries(
    [...branch.target.matchAll(/\{([^{}]+)\}/g)].map(([, name]) => [
      name!,
      'id/1',
    ]),
  );
  const options = {
    links: [],
    affordances: candidates,
    routeId: source,
    decideLink: () => ({ available: false as const }),
  };
  for (const available of [false, 'unknown'] as const) {
    expect(
      resolveRuntimeHypermedia({
        ...options,
        decideAffordance: () => ({ available }),
      }),
    ).toEqual({ _links: { curies: [EVIDENCE_CURIE] } });
  }
  expect(
    resolveRuntimeHypermedia({
      ...options,
      decideAffordance: () => ({
        available: true,
        parameters: {},
      }),
    })._links,
  ).not.toHaveProperty([branch.rel]);
  const decideAffordance = (action: typeof branch) =>
    action === branch
      ? { available: true as const, parameters }
      : { available: false as const };
  expect(
    resolveRuntimeHypermedia({ ...options, decideAffordance })._links[
      branch.rel
    ],
  ).toEqual({
    href: expect.stringMatching(/id%2F1.*\/compensations\//),
  });
  const forms = resolveRuntimeHypermedia({
    ...options,
    format: 'hal-forms',
    decideAffordance,
  });
  expect(forms._links).not.toHaveProperty([branch.rel]);
  expect(forms._templates?.[branch.templateKey]).toMatchObject({
    method: 'POST',
    target: expect.stringMatching(/id%2F1.*\/compensations\//),
  });
});
