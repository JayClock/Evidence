import { interactionProjection } from '../publish/interactionProjection.js';
import { executeOperator } from '@evidence/model-session';
import { validateProjection } from '../testing/validateProjection.js';
import { fixtureContract } from '../testing/contract.js';
import { operationFor } from '../testing/contract.js';
import { procurementEvolution } from '../testing/procurement.js';
import { halLinksFor } from './format.js';

const modeledBranches = () => {
  let model = procurementEvolution()[3]!;
  model.relationships.find(
    (edge) =>
      edge.sourceRef === '56f272c4-3923-57fe-a3a8-63d6189daea8' &&
      edge.targetRef === '99473381-f84a-57cd-a9e8-8d41c8866698',
  )!.sourceCardinality = { min: 0, max: 'many' };
  for (const [original, name] of [
    ['delivery', 'refund'],
    ['refund', 'penalty'],
  ]) {
    model = structuredClone(
      executeOperator(model, {
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          breachOutcomes: [
            {
              requestRef: model.entities.find(
                ({ key }) => key === `request.${original}`,
              )!.id,
              condition: '未按约完成',
              outcome: {
                kind: 'remedy_pair',
                remedyRequest: {
                  key: `request.${name}`,
                  name,
                  label: name === 'refund' ? '退款' : '违约金',
                  deadlineMeaning: '按补偿协议约定的截止时间支付',
                  responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
                },
                remedyConfirmation: {
                  key: `confirmation.${name}`,
                  name,
                  label: name === 'refund' ? '退款' : '违约金',
                  responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
                },
              },
            },
          ],
        },
      }).document,
    );
  }
  model = structuredClone(
    executeOperator(model, {
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        breachOutcomes: [
          {
            requestRef: model.entities.find(
              ({ key }) => key === 'request.penalty',
            )!.id,
            condition: '赔付未到账，移交法务',
            outcome: {
              kind: 'terminal',
              terminalRemedyKind: 'arbitration',
              handoff: {
                key: 'evidence.handoff',
                name: 'Legal Referral',
                label: '移交法务',
                responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
              },
            },
          },
        ],
      },
    }).document,
  );
  return fixtureContract(model);
};

it('projects each confirmed branch once and records legal hand-off rather than filing a case', () => {
  const snapshot = modeledBranches();
  const { routes, affordances } = snapshot;
  const ref = (key: string) =>
    routes.find(({ entityKey }) => entityKey === key)!.entityRef;
  const branchFor = (ref: string) =>
    routes.find(
      (route) =>
        route.method === 'POST' &&
        route.breachBranch?.breachedRequestRef === ref,
    )!;
  const refund = branchFor('56f272c4-3923-57fe-a3a8-63d6189daea8');
  expect(refund.purpose).toBe('compensate');
  expect(refund.path).toContain('/compensations/');
  expect(refund.parameterEntityRefs).toHaveProperty(
    'deliveryRequestId',
    '56f272c4-3923-57fe-a3a8-63d6189daea8',
  );
  expect(
    routes.filter(
      ({ entityRef, method }) =>
        entityRef === ref('request.refund') && method === 'POST',
    ),
  ).toEqual([refund]);
  const penalty = branchFor(ref('request.refund'));
  const escalation = branchFor(ref('request.penalty'));
  for (const id of [
    refund.id,
    penalty.id,
    `route.confirm.${ref('confirmation.refund')}`,
  ])
    expect(operationFor(snapshot, id)).toMatchObject({
      tags: ['flow:breach_compensation'],
    });
  expect(
    operationFor(snapshot, `route.read.${ref('request.refund')}`),
  ).toMatchObject({
    tags: ['flow:queries'],
  });
  expect(snapshot.openapi.tags?.map(({ name }) => name)).toEqual(
    expect.arrayContaining(['flow:breach_compensation', 'flow:escalation']),
  );
  expect(penalty.path.startsWith(refund.itemPath)).toBe(true);
  expect(escalation).toMatchObject({
    purpose: 'escalate',
    contextRef: refund.contextRef,
    entityRef: ref('evidence.handoff'),
    itemPath: '/handoffs/{handoffId}',
  });
  expect(escalation.path).toContain('/handoffs/');
  expect(escalation.path).not.toContain('/arbitration');
  expect(operationFor(snapshot, escalation.id)).toMatchObject({
    tags: ['flow:escalation'],
  });
  expect(escalation).toMatchObject({
    breachBranch: {
      kind: 'escalation',
      remedyKind: 'arbitration',
    },
    allowedPartyRoleRefs: ['60db6e9d-fb72-5844-a565-ecfdfeabe61b'],
  });
  for (const branch of [refund, penalty, escalation]) {
    const read = routes.find(
      ({ method, path }) => method === 'GET' && path === branch.path,
    )!;
    expect(read.breachBranch).toEqual(branch.breachBranch);
    const source = `route.read.${branch.breachBranch!.breachedRequestRef}`;
    const target = `route.read.${branch.entityRef}`;
    expect(snapshot.network.edges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceId: source,
          targetId: target,
          rel: 'ev:remedy',
          layer: 'navigation',
        }),
        expect.objectContaining({
          sourceId: target,
          targetId: source,
          rel: 'ev:breached-request',
          layer: 'navigation',
        }),
      ]),
    );
    expect(snapshot.network.entrypoints).not.toContain(read.id);
  }
  expect(
    new Set(
      affordances
        .filter(({ breachBranch }) => breachBranch)
        .map(({ targetRouteId }) => targetRouteId),
    ),
  ).toEqual(new Set([refund.id, penalty.id, escalation.id]));
  expect(
    affordances.some(
      ({ breachBranch, targetRouteId }) =>
        !breachBranch && targetRouteId === refund.id,
    ),
  ).toBe(false);
  expect(validateProjection(snapshot)).toEqual([]);
});

it('omits conditional links from static examples unless explicitly requested', () => {
  const snapshot = modeledBranches();
  const source = 'route.read.56f272c4-3923-57fe-a3a8-63d6189daea8';
  const candidates = snapshot.affordances.filter(
    ({ sourceRouteId }) => sourceRouteId === source,
  );
  const branch = candidates.find(
    ({ breachBranch }) => breachBranch !== undefined,
  )!;
  expect(halLinksFor([], candidates, source)).not.toHaveProperty([branch.rel]);
  expect(
    halLinksFor([], candidates, source, {
      includeConditionalActions: true,
    })[branch.rel],
  ).toMatchObject({ href: branch.target });
});

it('separates confirmation, terminal and remedy affordances in the interaction map', () => {
  const bundle = modeledBranches();
  const { resources } = interactionProjection(bundle);
  const delivery = resources.find(
    (resource) => resource.entityKey === 'request.delivery',
  )!;
  const actions = (state: string) =>
    delivery.states
      .find((row) => row.state === state)!
      .links.filter((link) => link.method === 'POST')
      .map((link) => link.halRel);
  expect(actions('open')).toContain('ev:confirm-delivery');
  expect(actions('open')).not.toContain('ev:compensate-refund');
  expect(actions('completed')).not.toContain('ev:confirm-delivery');
  expect(actions('breached')).toContain('ev:compensate-refund');
  expect(delivery.mermaid).toContain('stateDiagram-v2');
  expect(
    delivery.states.filter((row) => row.terminal).map((row) => row.state),
  ).toEqual(['completed', 'breached']);
});
