import type {
  DeliveryHypermediaEdge,
  DeliveryReviewRoute,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  candidateRoute,
  reviewRoute,
} from '@evidence-poc/desktop-testing/liveDelivery';
import type { DeliveryField } from '@evidence-poc/evidence-model-core';
import { describe, expect, it } from 'vitest';
import {
  resolveEntityApiView,
  type FlowStepRouteContext,
} from './resolveEntityApiView';

const entityRef = 'request.delivery';
const agreementRef = 'contract.purchase';
const field = (
  name: string,
  overrides: Partial<DeliveryField> = {},
): DeliveryField => ({
  name,
  label: name,
  required: true,
  valueType: 'int',
  reason: 'caller',
  meaning: '',
  ...overrides,
});
const sample = (
  responseBody: Record<string, unknown>,
  requestBody?: Record<string, unknown>,
): DeliveryReviewRoute['examples'] => [
  {
    storyId: 'purchase',
    stepId: 'step',
    storyKind: 'primary',
    expectedStatus: requestBody ? 202 : 200,
    label: '示例',
    value: responseBody,
    responseBody,
    requestBody,
  },
];
const amountExpression =
  'terms["unit_price"] * request.quantity + size("terms.unused")';
const amount = field('amount', {
  reason: 'derived',
  ruleRef: 'derive.amount',
  ruleExpression: amountExpression,
});
const stamped = field('received_at', { reason: 'service-time' });
const agreement = candidateRoute(
  reviewRoute('agreement', 'read', {
    entityRef: agreementRef,
    outputFields: [field('unit_price'), field('unused')],
    examples: sample({
      unit_price: 250,
      unused: 90,
      _templates: { delivery: { target: '/deliver' } },
    }),
  }),
);
const stockRegister = candidateRoute(
  reviewRoute('register-stock', 'register', { entityRef: 'thing.stock' }),
);
const stock = candidateRoute(
  reviewRoute('stock', 'read', { entityRef: 'thing.stock' }),
);
const write = candidateRoute(
  reviewRoute('delivery', 'request', {
    entityRef,
    fields: [field('quantity'), field('note', { required: false })],
    derived: [amount],
    stamped: [stamped],
    rules: [
      {
        id: 'derive.amount',
        kind: 'derivation',
        expression: amountExpression,
        resultType: 'int',
        bindings: { terms: { ref: agreementRef }, request: { ref: entityRef } },
      },
    ],
    outputFields: [amount, stamped],
    examples: sample(
      {
        amount: 500,
        received_at: '2026-12-05T00:00:00Z',
        _links: { self: { href: '/status' } },
      },
      { quantity: 2 },
    ),
  }),
);
const read = candidateRoute(
  reviewRoute('status', 'read', {
    entityRef,
    outputFields: [field('status')],
    examples: sample({ status: 'pending' }),
  }),
);
const extra = candidateRoute(
  reviewRoute('list', 'read', { entityRef, responseShape: 'collection' }),
  false,
);
const edge = (
  fromRouteId: string,
  toRouteId: string,
  rel: string,
  method: DeliveryHypermediaEdge['method'] = 'GET',
): DeliveryHypermediaEdge => ({
  fromRouteId,
  toRouteId,
  rel,
  method,
  href: `/${toRouteId}`,
});
const compensation = {
  kind: 'breach_compensation',
  relationshipRef: 'rel.breach',
  breachedRequestRef: entityRef,
  condition: 'deadline exceeded',
} as const;
const step: FlowStepRouteContext = {
  storyId: 'purchase',
  stepSequence: 2,
  entityRef,
  routeId: write.id,
  expectedStatus: 202,
  fixtureRouteIds: [stockRegister.id, agreement.id, stock.id, 'missing'],
};
const options = {
  entityRef,
  flowStepRoute: step,
  routes: [agreement, stockRegister, stock, extra, write, read],
  hypermediaFormat: 'hal-forms' as const,
  hypermedia: [
    edge('agreement', 'delivery', 'ev:delivery', 'POST'),
    edge('delivery', 'delivery', 'ev:ignore', 'POST'),
    edge('register-stock', 'stock', 'self'),
    edge('delivery', 'status', 'self'),
    edge('status', 'status', 'self'),
    edge('status', 'confirmation', 'ev:confirm', 'POST'),
    edge('status', 'result', 'ev:result'),
    {
      ...edge('status', 'refund', 'ev:refund', 'POST'),
      breachBranch: compensation,
    },
  ],
};

describe('resolveEntityApiView', () => {
  it('returns none for an object without routes', () => {
    expect(
      resolveEntityApiView({ ...options, entityRef: 'role.buyer' }),
    ).toEqual({ kind: 'none' });
  });

  it('prioritizes a write and keeps secondary reads in order outside a flow step', () => {
    expect(resolveEntityApiView({ ...options, flowStepRoute: null })).toEqual({
      kind: 'static',
      primary: write,
      secondaryReads: [extra, read],
    });
  });

  it('keeps other objects and read-only steps in the static view', () => {
    expect(
      resolveEntityApiView({ ...options, entityRef: agreementRef }),
    ).toEqual({ kind: 'static', primary: agreement, secondaryReads: [] });
    expect(
      resolveEntityApiView({
        ...options,
        entityRef: agreementRef,
        flowStepRoute: {
          ...step,
          entityRef: agreementRef,
          routeId: agreement.id,
        },
      }),
    ).toMatchObject({ kind: 'static' });
  });

  it('derives the three stages from projected edges, CEL bindings, and primary examples', () => {
    const view = resolveEntityApiView(options);
    expect(view).toMatchObject({
      kind: 'flow_chain',
      preReads: [
        {
          route: agreement,
          entryPoints: ['_templates["delivery"]'],
          consumedOutputs: [{ name: 'terms.unit_price', sampleValue: 250 }],
          sampleJson: agreement.examples[0]?.responseBody,
        },
        { route: stock, entryPoints: [], consumedOutputs: [] },
      ],
      preHandoff: {
        rel: 'ev:delivery',
        halFormsText: '↳ _templates["delivery"]（含 target + 1 项必填声明）',
        gateRoles: ['采购方'],
      },
      write: {
        route: write,
        isActiveStep: true,
        expectedStatus: 202,
        isAsyncAccepted: true,
        inputs: [
          { name: 'quantity', required: true, sampleValue: 2 },
          { name: 'note', required: false },
        ],
        process: [
          {
            kind: 'derived',
            expression: amount.ruleExpression,
            field: { name: 'amount', sampleValue: 500 },
          },
          {
            kind: 'stamped',
            field: { name: 'received_at', sampleValue: '2026-12-05T00:00:00Z' },
          },
        ],
        outputs: [
          { name: 'amount', sampleValue: 500 },
          { name: 'received_at' },
        ],
        requestExample: write.examples[0]?.requestBody,
        responseExample: write.examples[0]?.responseBody,
      },
      postHandoff: '202 响应头 Location + _links.self 指向状态轮询端点',
      postReads: [
        {
          route: read,
          outputSummary: [{ name: 'status', sampleValue: 'pending' }],
          affordances: [
            { rel: 'ev:confirm', method: 'POST' },
            { rel: 'ev:result', method: 'GET' },
            { rel: 'ev:refund', breachBranch: compensation },
          ],
        },
      ],
      extraReads: [{ id: extra.id, selected: false }],
    });
  });

  it('uses HAL link syntax and prefers the bound write over the primary write', () => {
    const alternate = { ...write, id: 'alternate' };
    expect(
      resolveEntityApiView({
        ...options,
        hypermediaFormat: 'hal',
        routes: [alternate, ...options.routes],
      }),
    ).toMatchObject({
      preReads: [
        { entryPoints: ['_links["ev:delivery"].href'] },
        { entryPoints: [] },
      ],
      preHandoff: { halText: '↳ _links["ev:delivery"].href' },
      write: { route: write },
    });
  });

  it('falls back to the entity write and detail GET without edges or examples', () => {
    const bareWrite = {
      ...write,
      examples: [],
      derived: [{ ...amount, ruleExpression: 'terms.' }],
    };
    const bareRead = { ...read, examples: [] };
    expect(
      resolveEntityApiView({
        ...options,
        flowStepRoute: { ...step, routeId: null, expectedStatus: 201 },
        routes: [agreement, bareWrite, bareRead],
        hypermedia: [],
      }),
    ).toMatchObject({
      kind: 'flow_chain',
      preHandoff: null,
      preReads: [{ consumedOutputs: [] }],
      write: {
        route: bareWrite,
        isActiveStep: false,
        requestExample: undefined,
        responseExample: undefined,
        isAsyncAccepted: false,
      },
      postHandoff: '响应头 Location + _links.self 指向规范详情端点',
      postReads: [{ route: bareRead, sampleJson: undefined, affordances: [] }],
    });
  });

  it('keeps the modeled rejection status without promising a result resource', () => {
    expect(
      resolveEntityApiView({
        ...options,
        flowStepRoute: { ...step, expectedStatus: 409 },
      }),
    ).toMatchObject({
      write: { expectedStatus: 409, exampleStatus: 202, outputs: [] },
      postHandoff: null,
      postReads: [],
    });
  });
});
