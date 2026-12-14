import { readModelRoot } from '@evidence/model-io';
import type { DomainModelDocument } from '@evidence/schema';

import { API_FIXTURES } from '../testing/fixtures.js';
import { sharedConfirmationModel } from '../testing/fulfillment.js';
import { generateDeliveryContract } from '../openapi/contractBuilder.js';

import { buildDeliveryRoutes } from './routes.js';

const model = async (): Promise<DomainModelDocument> => {
  const { document } = await readModelRoot(`${API_FIXTURES}full-lifecycle/fm`);

  return document;
};

describe('buildDeliveryRoutes', () => {
  it.each([
    ['precondition', 'before_emit', 409],
    ['invariant', 'on_emit', 409],
    ['eligibility', 'before_emit', 422],
  ] as const)(
    'declares the rejection of a top-level %s on the RFP POST',
    async (kind, event, status) => {
      const document = await model();
      const entry = buildDeliveryRoutes(document).find(
        ({ purpose }) => purpose === 'open',
      )!;
      expect(entry.responses.map((response) => response.status)).not.toContain(
        409,
      );
      document.rules.push({
        type: 'rule',
        id: 'rule.inquiry',
        kind,
        label: '询价条件',
        description: '校验询价内容',
        contextRef: entry.contextRef,
        trigger: { event, subjectRef: entry.entityRef },
        bindings: {},
        expression: 'true',
        resultType: 'bool',
      });
      const routes = buildDeliveryRoutes(document);
      const write = routes.find(({ id }) => id === entry.id)!;
      expect(write.responses.filter((r) => r.status === status)).toHaveLength(
        1,
      );
      const { openapi } = generateDeliveryContract(document, routes);
      expect(
        openapi.paths[entry.path]?.post?.responses?.[status],
      ).toBeDefined();
    },
  );

  it('gives every fulfillment pair a request route and one confirm route per confirmation', async () => {
    const routes = buildDeliveryRoutes(await model());
    const paymentRequest = routes.find(
      (route) =>
        route.id === 'route.request.05d382d1-d743-5da3-8985-3f8277790a2c',
    );
    const paymentConfirm = routes.find(
      (route) =>
        route.id === 'route.confirm.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    );

    expect(paymentRequest?.rules.map(({ id }) => id)).not.toContain(
      'rule.payment-completed',
    );
    expect(paymentConfirm?.rules).toContainEqual(
      expect.objectContaining({
        id: 'rule.payment-completed',
        trigger: {
          event: 'on_emit',
          subjectRef: paymentConfirm?.entityRef,
          requestRef: paymentRequest?.entityRef,
        },
      }),
    );
    expect(paymentRequest?.method).toBe('POST');
    expect(paymentRequest?.path).toBe(
      '/product-procurements/{contractId}/payment',
    );
    expect(paymentConfirm?.path).toBe(
      '/product-procurements/{contractId}/payment/confirmation',
    );
    expect(paymentConfirm?.requestRef).toBe(
      '05d382d1-d743-5da3-8985-3f8277790a2c',
    );
    expect(paymentConfirm?.contextRef).toBe(
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    );
    expect(paymentConfirm?.itemPath).toBe(
      '/payment-confirmations/{paymentConfirmationId}',
    );
    expect(
      routes.find(
        ({ id }) => id === 'route.read.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      ),
    ).toMatchObject({
      path: paymentConfirm?.itemPath,
      method: 'GET',
      parameterEntityRefs: {
        paymentConfirmationId: '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      },
    });
    expect(
      routes.some(
        ({ method, path }) => method === 'GET' && path === paymentConfirm?.path,
      ),
    ).toBe(true);
  });

  it('appends to a contract-scoped collection when the request is a singleton', async () => {
    const document = await model();
    const edge = document.relationships.find(
      ({ id }) => id === 'relation.payment-request-precedes-confirmation',
    )!;
    edge.sourceCardinality = { min: 0, max: 'many' };
    const routes = buildDeliveryRoutes(document).filter(
      ({ entityRef }) => entityRef === '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    );
    expect(routes).toMatchObject([
      {
        method: 'POST',
        path: '/product-procurements/{contractId}/payments',
      },
      {
        method: 'GET',
        path: '/product-procurements/{contractId}/payments',
        responseShape: 'collection',
      },
      {
        method: 'GET',
        path: '/payment-confirmations/{paymentConfirmationId}',
        responseShape: 'item',
      },
    ]);
    expect(new Set(routes.map(({ itemPath }) => itemPath))).toEqual(
      new Set(['/payment-confirmations/{paymentConfirmationId}']),
    );
  });

  it('keeps direct write addresses when a confirmation cites another pair as its basis', async () => {
    const document = await model();
    const receiptEdge = document.relationships.find(
      ({ id }) => id === 'relation.payment-request-precedes-confirmation',
    )!;
    const receipt = document.entities.find(
      ({ id }) => id === receiptEdge.sourceRef,
    )!;
    const bill = document.entities.find(
      ({ id }) => id === receiptEdge.targetRef,
    )!;
    document.entities.push(
      {
        ...receipt,
        id: 'c64bb05e-1a77-52b2-ae50-f71360180270',
        key: 'confirmation.balance',
      },
      {
        ...bill,
        id: 'ef5537a1-4e07-580c-a85f-d2e4a1889fc8',
        key: 'request.balance',
      },
    );
    document.relationships.push({
      ...receiptEdge,
      id: 'balance-confirms',
      sourceRef: 'c64bb05e-1a77-52b2-ae50-f71360180270',
      targetRef: 'ef5537a1-4e07-580c-a85f-d2e4a1889fc8',
    });
    const payments = () =>
      buildDeliveryRoutes(document)
        .filter(({ purpose }) => purpose === 'confirm')
        .map(({ id, path }) => [id, path]);
    const original = payments();
    document.relationships.unshift({
      ...receiptEdge,
      id: 'balance-cites-payment',
      sourceRef: 'c64bb05e-1a77-52b2-ae50-f71360180270',
      targetRef: receipt.id,
    });
    expect(payments()).toEqual(original);
  });

  it('creates one shared resource and traces it from each request item', async () => {
    const routes = buildDeliveryRoutes(await sharedConfirmationModel()).filter(
      ({ entityRef }) => entityRef === '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    );
    expect(routes).toMatchObject([
      {
        method: 'POST',
        path: '/product-procurements/{contractId}/confirmations/payments',
        requestRefs: [
          '05d382d1-d743-5da3-8985-3f8277790a2c',
          '01000012-0000-5000-8000-000000000000',
        ],
        fields: expect.arrayContaining([
          expect.objectContaining({ name: 'request_ids', required: true }),
        ]),
      },
      {
        method: 'GET',
        path: '/product-procurements/{contractId}/payment-balance/payments',
        responseShape: 'collection',
      },
      {
        method: 'GET',
        path: '/product-procurements/{contractId}/payments/{paymentId}/payments',
        responseShape: 'collection',
      },
      {
        method: 'GET',
        path: '/payment-confirmations/{paymentConfirmationId}',
        responseShape: 'item',
      },
    ]);
  });

  it('keeps a derived amount and a business time out of the caller inputs', async () => {
    const routes = buildDeliveryRoutes(await model());
    const sign = routes.find((route) => route.purpose === 'sign');

    expect(sign?.fields.map((field) => field.name)).toContain('quantity');
    expect(sign?.stamped.map((field) => field.name)).toEqual(['signed_at']);
    expect(sign?.fields.map((field) => field.name)).not.toContain('signed_at');
    expect(sign?.fields.map((field) => field.name)).not.toContain('id');
  });

  it.each([false, true])(
    'lets bound parties read details and ledgers and only the responsible party write (async: %s)',
    async (asyncAcceptance) => {
      const document = await sharedConfirmationModel();
      const request = document.entities.find(
        ({ id }) => id === '05d382d1-d743-5da3-8985-3f8277790a2c',
      )!;
      if (request.category !== 'evidence')
        throw new Error('Expected a request');
      if (asyncAcceptance) request.asyncAcceptance = true;
      const routes = buildDeliveryRoutes(document);
      const payment = routes.filter(({ entityRef }) =>
        [
          '05d382d1-d743-5da3-8985-3f8277790a2c',
          '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
        ].includes(entityRef),
      );
      expect(
        payment.some(({ responseShape }) => responseShape === 'collection'),
      ).toBe(true);
      for (const route of payment.filter(({ method }) => method === 'GET'))
        expect(route.allowedPartyRoleRefs).toEqual([
          '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
          '22667a55-c54f-56d5-a518-5e0c4b24d730',
        ]);
      expect(
        payment.find(({ purpose }) => purpose === 'request')
          ?.allowedPartyRoleRefs,
      ).toEqual(['22667a55-c54f-56d5-a518-5e0c4b24d730']);
      expect(
        payment.find(({ purpose }) => purpose === 'confirm')
          ?.allowedPartyRoleRefs,
      ).toEqual(['9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634']);
    },
  );

  it('keeps fulfillment writes internal when no responsible party is declared', async () => {
    const document = await model();
    for (const entity of document.entities) {
      if (
        entity.category === 'evidence' &&
        [
          '05d382d1-d743-5da3-8985-3f8277790a2c',
          '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
        ].includes(entity.id)
      )
        delete entity.responsibleRoleRef;
    }
    const routes = buildDeliveryRoutes(document);
    for (const id of [
      'route.request.05d382d1-d743-5da3-8985-3f8277790a2c',
      'route.confirm.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    ])
      expect(routes.find((route) => route.id === id)).toMatchObject({
        allowedPartyRoleRefs: [],
        exposure: 'internal',
      });
    expect(
      routes.find(
        ({ id }) => id === 'route.sign.25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
      )?.allowedPartyRoleRefs,
    ).toEqual([
      '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      '22667a55-c54f-56d5-a518-5e0c4b24d730',
    ]);
  });

  it('uses only local played Party Roles for an open channel', async () => {
    const routes = buildDeliveryRoutes(await model());
    const channel = routes.filter(
      (route) => route.contextRef === '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
    );
    expect(channel.find(({ purpose }) => purpose === 'open')).toMatchObject({
      path: '/product-inquiries',
      allowedPartyRoleRefs: ['27e04af5-c639-590b-b968-20a97d292cbf'],
    });
    expect(channel.find(({ purpose }) => purpose === 'propose')).toMatchObject({
      allowedPartyRoleRefs: ['676e68c5-dc75-5cbd-a85f-2328158acb85'],
    });
    expect(
      channel.every(
        ({ contextRef }) =>
          contextRef === '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      ),
    ).toBe(true);
    for (const route of channel.filter(({ method }) => method === 'GET'))
      expect(route.allowedPartyRoleRefs).toEqual([
        '27e04af5-c639-590b-b968-20a97d292cbf',
        '676e68c5-dc75-5cbd-a85f-2328158acb85',
      ]);
  });

  it('authorizes an unsigned channel and excludes unplayed roles', async () => {
    const document = await model();
    const rfp = document.entities.find(
      ({ id }) => id === '95232770-9aee-515f-aaef-2b64df229d8a',
    );
    if (rfp?.category !== 'evidence') throw new Error('Missing RFP');
    delete rfp.responsibleRoleRef;
    document.relationships = document.relationships.filter(
      ({ id, targetRef }) =>
        id !== 'relation.quotation-precedes-procurement' &&
        targetRef !== '676e68c5-dc75-5cbd-a85f-2328158acb85',
    );
    const routes = buildDeliveryRoutes(document);
    const route = (purpose: string) =>
      routes.find((r) => r.purpose === purpose);
    expect(route('open')?.allowedPartyRoleRefs).toEqual([
      '27e04af5-c639-590b-b968-20a97d292cbf',
    ]);
    expect(route('propose')).toMatchObject({
      allowedPartyRoleRefs: [],
      exposure: 'internal',
    });
    expect(
      routes.find(
        ({ id }) => id === 'route.read.95232770-9aee-515f-aaef-2b64df229d8a',
      ),
    ).toMatchObject({
      allowedPartyRoleRefs: ['27e04af5-c639-590b-b968-20a97d292cbf'],
    });
  });

  it('keeps a draft channel write internal if it still cites a contract role', async () => {
    const document = await model();
    const rfp = document.entities.find(
      ({ id }) => id === '95232770-9aee-515f-aaef-2b64df229d8a',
    );
    if (rfp?.category !== 'evidence') throw new Error('Missing RFP');
    rfp.responsibleRoleRef = '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634';

    expect(
      buildDeliveryRoutes(document).find(({ purpose }) => purpose === 'open'),
    ).toMatchObject({
      allowedPartyRoleRefs: [],
      exposure: 'internal',
    });
  });

  it('reads a domain Context instead of writing it', async () => {
    const routes = buildDeliveryRoutes(await model()).filter(
      (route) => route.contextRef === 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
    );

    expect(routes.length).toBeGreaterThan(0);
    expect(routes.every((route) => route.method === 'GET')).toBe(true);
  });

  it('nests a quote under the enquiry it actually answers', async () => {
    const routes = buildDeliveryRoutes(await model());
    const propose = routes.find((route) => route.purpose === 'propose');

    expect(propose?.path).toBe(
      '/product-inquiries/{inquiryId}/product-quotation',
    );
    expect(propose?.summary).toContain('回应商品询价');
  });

  // Regression for 6a10fd50a.
  it.each([false, true])(
    'uses only the referenced enquiry as the quote entrance (reversed: %s)',
    async (reverse) => {
      const document = await model();
      const reference = document.relationships.find(
        ({ id }) => id === 'relation.inquiry-precedes-quotation',
      )!;
      const inquiry = document.entities.find(
        ({ id }) => id === reference.targetRef,
      )!;
      if (inquiry.category !== 'evidence') throw new Error('Missing enquiry');
      const alternatives = [
        inquiry,
        ...[1, 2].map((n) => ({
          ...inquiry,
          id: `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
          key: `rfp.supplement-${n}`,
          label: `补充询价 ${n}`,
        })),
      ];
      document.entities.push(...alternatives.slice(1));
      const channel = document.entities.find(
        ({ id }) => id === inquiry.contextRef,
      );
      if (channel?.category !== 'context') throw new Error('Missing channel');
      channel.rootRefs = alternatives.map(({ id }) => id);
      if (reverse) document.entities.reverse();
      for (const target of alternatives) {
        reference.targetRef = target.id;
        const routes = buildDeliveryRoutes(document);
        const origin = routes.find(
          (route) => route.purpose === 'open' && route.entityRef === target.id,
        )!;
        const proposals = routes.filter(
          (route) =>
            route.entityRef === reference.sourceRef &&
            route.purpose === 'propose',
        );
        expect(proposals).toMatchObject([
          {
            channelBasisRef: target.id,
            path: expect.stringContaining(origin.itemPath + '/'),
          },
        ]);
      }
    },
  );

  it('leaves a quote at its business root when the model ties it to no enquiry', async () => {
    const document = await model();
    const orphaned = {
      ...document,
      relationships: document.relationships.filter(
        (relationship) =>
          relationship.id !== 'relation.inquiry-precedes-quotation',
      ),
    };
    const channel = orphaned.entities.find(
      (entity) =>
        entity.category === 'context' && entity.kind === 'pre_contract',
    );
    if (channel?.category !== 'context') throw new Error('Missing channel');
    channel.rootRefs = undefined;
    const propose = buildDeliveryRoutes(orphaned).find(
      (route) => route.purpose === 'propose',
    );
    expect(propose?.path).toBe('/product-quotations');
    expect(propose?.channelBasisRef).toBeUndefined();
  });

  it('follows both endpoint cardinalities and keeps unplayed roles internal', async () => {
    const document = await model();
    const changed = {
      ...document,
      relationships: document.relationships.map((edge) =>
        edge.id === 'relation.contract-precedes-payment-request'
          ? { ...edge, sourceCardinality: { min: 0, max: 'many' as const } }
          : edge,
      ),
    };
    const routes = buildDeliveryRoutes(changed);
    expect(
      routes.find(
        (route) =>
          route.id === 'route.request.05d382d1-d743-5da3-8985-3f8277790a2c',
      ),
    ).toMatchObject({
      shape: 'collection',
      itemPath: '/payment-requests/{paymentRequestId}',
      allowedPartyRoleRefs: ['22667a55-c54f-56d5-a518-5e0c4b24d730'],
      exposure: 'external',
    });
    expect(
      routes.find(
        (route) =>
          route.id === 'route.confirm.3625d3a3-dedc-5dee-86b0-05af5d63dac2',
      )?.path,
    ).toContain('/payment-requests/{paymentRequestId}/confirmation');
    expect(
      routes.find(
        (route) =>
          route.id === 'route.request.f01916ea-c3a2-51fb-8918-d65f17272676',
      ),
    ).toMatchObject({
      allowedPartyRoleRefs: [],
      exposure: 'internal',
    });
    const reversed = {
      ...changed,
      relationships: changed.relationships.map((edge) => ({
        ...edge,
        sourceRef: edge.targetRef,
        targetRef: edge.sourceRef,
        sourceCardinality: edge.targetCardinality,
        targetCardinality: edge.sourceCardinality,
      })),
    };
    expect(
      buildDeliveryRoutes(reversed).find(
        (route) =>
          route.id === 'route.request.05d382d1-d743-5da3-8985-3f8277790a2c',
      )?.shape,
    ).toBe('collection');
  });

  it('projects independent signing operations for two contracts signed from the same proposal', async () => {
    const document = await model();
    const signing = document.relationships.find(
      ({ id }) => id === 'relation.quotation-precedes-procurement',
    )!;
    const routesFromQuote = () =>
      buildDeliveryRoutes(document).filter(({ id }) =>
        id.startsWith(`route.sign-from-${signing.sourceRef}.`),
      );
    const [procurement] = routesFromQuote();
    const paymentId = '42d11755-4444-59b1-b58b-9d3dc0e957f1';
    document.relationships.push({
      ...signing,
      id: 'relation.quotation-precedes-payment',
      targetRef: paymentId,
    });
    const routes = routesFromQuote();
    expect(routes).toHaveLength(2);
    expect(routes).toContainEqual(procurement);
    const payment = routes.find(({ entityRef }) => entityRef === paymentId)!;
    expect(payment).toMatchObject({
      method: 'POST',
      contextRef: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      allowedPartyRoleRefs: ['27e04af5-c639-590b-b968-20a97d292cbf'],
      exposure: 'external',
    });
    expect(payment.path).not.toBe(procurement!.path);
  });

  it('falls back to played channel parties when no acceptor is specified by the proposal', async () => {
    const document = await model();
    const proposal = document.entities.find(
      ({ key }) => key === 'proposal.product-quotation',
    );
    if (proposal?.category !== 'evidence') throw new Error('Missing proposal');
    const roles = () =>
      buildDeliveryRoutes(document).find(({ id }) =>
        id.startsWith(`route.sign-from-${proposal.id}.`),
      )!.allowedPartyRoleRefs;
    const inquirer = '27e04af5-c639-590b-b968-20a97d292cbf';
    const quoter = '676e68c5-dc75-5cbd-a85f-2328158acb85';
    delete proposal.responsibleRoleRef;
    expect(roles()).toEqual([inquirer, quoter]);
    proposal.responsibleRoleRef = quoter;
    document.relationships = document.relationships.filter(
      ({ kind, targetRef }) => kind !== 'plays_role' || targetRef !== inquirer,
    );
    expect(roles()).toEqual([quoter]);
    document.relationships = document.relationships.filter(
      ({ kind, targetRef }) => kind !== 'plays_role' || targetRef !== quoter,
    );
    expect(roles()).toEqual([]);
  });

  it('gives every created resource a canonical GET, including proposal signing', async () => {
    const routes = buildDeliveryRoutes(await model());
    for (const route of routes.filter((route) => route.method === 'POST')) {
      expect(
        routes.some(
          (read) =>
            read.method === 'GET' &&
            read.path === route.itemPath &&
            read.entityRef === route.entityRef,
        ),
      ).toBe(true);
    }
    const sign = routes.find(
      (route) =>
        route.id ===
        'route.sign-from-d1a05da0-3a76-5036-bd46-4532ecee98e7.25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    );
    expect(sign).toMatchObject({
      path: '/product-inquiries/{inquiryId}/product-quotation/product-procurements',
      itemPath: '/product-procurements/{contractId}',
      contextRef: '35c9520e-e827-5d80-9f42-d2a4e1ad217f',
      allowedPartyRoleRefs: ['27e04af5-c639-590b-b968-20a97d292cbf'],
    });
  });

  it('keeps addresses when contexts move or a projection is scoped', async () => {
    const document = await model();
    const paths = (routes: ReturnType<typeof buildDeliveryRoutes>) =>
      routes
        .map(({ id, path, itemPath }) => ({ id, path, itemPath }))
        .sort((a, b) => a.id.localeCompare(b.id));
    const original = buildDeliveryRoutes(document);
    const moved = JSON.parse(
      JSON.stringify(document).replaceAll(
        'b42f9151-623d-5450-b4a0-8d9713d923bf',
        'context.new-deployment',
      ),
    );
    expect(paths(buildDeliveryRoutes(moved))).toEqual(paths(original));
    expect(
      paths(
        buildDeliveryRoutes(
          document,
          new Set(['b42f9151-623d-5450-b4a0-8d9713d923bf']),
        ),
      ),
    ).toEqual(
      paths(
        original.filter(
          (route) =>
            route.contextRef === 'b42f9151-623d-5450-b4a0-8d9713d923bf',
        ),
      ),
    );
  });

  it('states the derivations a service owns instead of exposing them as inputs', async () => {
    const routes = buildDeliveryRoutes(await model());
    const confirm = routes.find(
      (route) =>
        route.id === 'route.confirm.f168846a-200b-52a5-b6dd-4eee78db1d3b',
    );

    for (const field of [
      ...(confirm?.derived ?? []),
      ...(confirm?.stamped ?? []),
    ]) {
      expect(confirm?.fields.map((input) => input.name)).not.toContain(
        field.name,
      );
    }
  });
});
