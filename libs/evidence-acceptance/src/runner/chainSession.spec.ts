import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { readModelDirectory } from '@evidence/model-io';
import { describe, expect, it, vi } from 'vitest';
import { buildDelivery, buildDeliveryRoutes } from '@evidence/api';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { startChainSession } from './chainSession.js';
import * as stubServer from './stubs/stubServer.js';
import { modelDailyDeadlines } from '../../tests/support/dailyDeadlines.js';

describe('chain session', () => {
  it('walks real affordances, isolates a negative case and resets captures', async () => {
    const model = createAcceptanceModel();
    modelDailyDeadlines(model);
    const delivery = buildDelivery(model, {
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
      expect(second!.dependencies).toContain(first!.ref);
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
      const unauthenticated = projection.flows.find(
        ({ derivation, steps }) =>
          derivation?.rule === 'auth.unauthenticated' &&
          steps.at(-1)?.route.method === 'POST',
      )!;
      const missingAuth = await session.invoke({
        stepRef: unauthenticated.derivation!.sourceStepRef,
        caseId: unauthenticated.id,
      });
      expect(
        missingAuth.receipt,
        JSON.stringify(missingAuth.receipt),
      ).toMatchObject({ passed: true, status: 401 });
      expect((await session.reset()).steps[1]!.url).toBeUndefined();
      expect(session.snapshot().caseReceipts).toEqual({});
    } finally {
      await session.close();
    }
  });
});

it('discovers signing as the inquirer and continues from the canonical order in a stub chain', async () => {
  const { document: model } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../../examples/commodity-rfp/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  const delivery = buildDelivery(model);
  const { routes, openapi } = delivery;
  const projection = projectAcceptanceTests(model, routes, undefined, openapi, {
    delivery,
  });
  const flow = projection.flows.find(
    ({ id }) => id === 'order-from-quotation',
  )!;
  expect(flow.steps.map(({ ref }) => ref.split('#')[1])).toEqual([
    'inquire',
    'quote',
    'sign',
    'bill',
    'pay',
    'ship',
    'deliver',
    'invoice',
    'issued',
  ]);
  const [, quote, sign, bill] = flow.steps;
  expect(sign!.navigation).toMatchObject({
    kind: 'follow-hal',
    fromStepRef: quote!.ref,
    rel: 'ev:sign-commodity-order',
    optional: true,
  });
  expect(sign!.contextRef).toBe(quote!.contextRef);
  expect(sign!.contextRef).not.toBe(bill!.contextRef);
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
    for (const [index, step] of flow.steps.entries()) {
      expect(session.snapshot().steps[index]?.url, step.ref).toBeDefined();
      const { receipt } = await session.invoke({ stepRef: step.ref });
      expect(receipt, JSON.stringify(receipt)).toMatchObject({ passed: true });
    }
  } finally {
    await session.close();
  }
});

it('discovers a revised proposal from the same RFP once the first proposal passes', async () => {
  const { document: model } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../../examples/home-renovation/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  const delivery = buildDelivery(model);
  const { routes, openapi } = delivery;
  const projection = projectAcceptanceTests(model, routes, undefined, openapi, {
    delivery,
  });
  const session = await startChainSession(
    projection,
    {
      ...delivery,
      model,
      document: openapi,
      contextIds: [...new Set(routes.map(({ contextRef }) => contextRef))],
    },
    'custom-design',
    { mode: 'stub' },
    new AbortController().signal,
  );
  try {
    const [brief, first, revised] = session.snapshot().steps;
    expect(revised).toMatchObject({
      ref: 'custom-design#revised-design',
      dependencies: [brief!.ref, first!.ref],
      navigation: {
        kind: 'follow-hal',
        fromStepRef: brief!.ref,
        rel: 'ev:propose-design',
      },
    });
    const { receipt: briefReceipt, snapshot: afterBrief } =
      await session.invoke({ stepRef: brief!.ref });
    expect(briefReceipt, JSON.stringify(briefReceipt)).toMatchObject({
      passed: true,
    });
    expect(briefReceipt.navigation).not.toContainEqual(
      expect.objectContaining({ rel: 'ev:propose-design' }),
    );
    expect(afterBrief.steps[1]?.url).toBeDefined();
    expect(afterBrief.steps[2]?.url).toBeUndefined();

    const { receipt: firstReceipt, snapshot: afterFirst } =
      await session.invoke({ stepRef: first!.ref });
    expect(firstReceipt, JSON.stringify(firstReceipt)).toMatchObject({
      passed: true,
    });
    expect(afterFirst.steps[2]?.url).toBe(firstReceipt.url);

    const { receipt, snapshot } = await session.invoke({
      stepRef: revised!.ref,
    });
    expect(receipt, JSON.stringify(receipt)).toMatchObject({
      passed: true,
      status: 201,
    });
    expect(snapshot.steps[3]?.url).toMatch(
      /\/designs\/custom-design-revised-design\/renovations$/,
    );
    for (const { ref } of snapshot.steps.slice(3)) {
      const { receipt: result } = await session.invoke({ stepRef: ref });
      expect(result, JSON.stringify(result)).toMatchObject({ passed: true });
    }
  } finally {
    await session.close();
  }
});

it('closes the replacement stub when a session is stopped during reset', async () => {
  const model = createAcceptanceModel();
  modelDailyDeadlines(model);
  const delivery = buildDelivery(model);
  const { routes, openapi } = delivery;
  const projection = projectAcceptanceTests(model, routes, undefined, openapi, {
    delivery,
  });
  const flow = projection.flows.find(({ origin }) => origin === 'authored')!;
  const abort = new AbortController();
  const { promise: retiring, resolve: notifyRetiring } =
    Promise.withResolvers<void>();
  const { promise: resume, resolve: finishRetiring } =
    Promise.withResolvers<void>();
  const start = stubServer.startContractStubs;
  const closedReplacement = vi.fn();
  const spy = vi
    .spyOn(stubServer, 'startContractStubs')
    .mockImplementationOnce(async (...args) => {
      const stub = await start(...args);
      return {
        ...stub,
        async close() {
          notifyRetiring();
          await resume;
          await stub.close();
        },
      };
    })
    .mockImplementationOnce(async (...args) => {
      const stub = await start(...args);
      return {
        ...stub,
        async close() {
          await stub.close();
          closedReplacement();
        },
      };
    });
  try {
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
      abort.signal,
    );
    const reset = expect(session.reset()).rejects.toThrow(/abort/i);
    try {
      await retiring;
      abort.abort();
      await session.close();
      expect(closedReplacement).toHaveBeenCalledOnce();
    } finally {
      finishRetiring();
      await reset;
    }
  } finally {
    spy.mockRestore();
  }
});

it('keeps a 202 receipt and discovers the delegated callback', async () => {
  const model = createAcceptanceModel();
  modelDailyDeadlines(model);
  const steps = model.stories[0]!.steps;
  const request = model.entities.find(
    ({ id }) => id === steps[1]?.workObjectRef,
  );
  const callback = model.entities.find(
    ({ id }) => id === steps[2]?.workObjectRef,
  );
  if (
    request?.category !== 'evidence' ||
    callback?.category !== 'evidence' ||
    !callback.contextRef
  )
    throw new Error('Expected request and confirmation');
  request.asyncAcceptance = true;
  const roleRef = '01000005-0000-5000-8000-000000000000';
  model.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'third_party',
    id: roleRef,
    key: 'role.notifier',
    name: 'Notifier',
    label: '通知方',
    contextRef: callback.contextRef,
  });
  callback.callbackRoleRefs = [roleRef];
  steps[2]!.actorRef = roleRef;
  const delivery = buildDelivery(model, {
    schemaVersion: '1.0',
    selectedOptionalRouteIds: buildDeliveryRoutes(model).map(({ id }) => id),
  });
  const { routes, openapi } = delivery;
  const projection = projectAcceptanceTests(model, routes, undefined, openapi, {
    delivery,
  });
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
    const refs = flow.steps.map(({ ref }) => ref);
    await session.invoke({ stepRef: refs[0]! });
    const { receipt, snapshot } = await session.invoke({ stepRef: refs[1]! });
    expect(receipt, JSON.stringify(receipt)).toMatchObject({
      status: 202,
      passed: true,
    });
    expect(snapshot.steps[2]).toMatchObject({
      callback: true,
      url: expect.any(String),
    });
    const result = await session.invoke({ stepRef: refs[2]! });
    expect(result.receipt, JSON.stringify(result.receipt)).toMatchObject({
      status: 201,
      passed: true,
    });
  } finally {
    await session.close();
  }
});

it('uses an explicitly mapped context backend but keeps an out-of-origin affordance locked', async () => {
  const model = createAcceptanceModel();
  modelDailyDeadlines(model);
  const delivery = buildDelivery(model, {
    schemaVersion: '1.0',
    selectedOptionalRouteIds: buildDeliveryRoutes(model).map(({ id }) => id),
  });
  const { routes, openapi } = delivery;
  const projection = projectAcceptanceTests(model, routes, undefined, openapi, {
    delivery,
  });
  const flow = projection.flows.find(({ origin }) => origin === 'authored')!;
  const context = flow.steps[0]!.contextRef;
  const calls: string[] = [];
  const server = createServer((request, response) => {
    calls.push(`${request.method} ${request.url}`);
    if (request.method !== 'POST') {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(201, {
      'content-type': 'application/hal+json',
      location: '/agreements/agr-remote',
    });
    response.end(
      JSON.stringify({
        id: 'agr-remote',
        signed_at: flow.steps[0]!.asOf,
        _links: {
          curies: [
            {
              name: 'ev',
              href: 'https://evidence.local/rels/{rel}',
              templated: true,
            },
          ],
          self: { href: '/agreements/agr-remote' },
          'ev:request-payment': {
            href: 'http://127.0.0.1:1/agreements/agr-remote/payments',
          },
        },
      }),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const backend = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const signal = new AbortController();
  try {
    const session = await startChainSession(
      projection,
      { ...delivery, model, document: openapi, contextIds: [context] },
      flow.id,
      {
        mode: 'backend',
        baseUrl: 'http://unused.evidence.invalid',
        stubMap: { [context]: backend },
      },
      signal.signal,
    );
    try {
      const [entry, next] = session.snapshot().steps;
      expect(entry?.url).toBe(`${backend}/agreements`);
      const { receipt, snapshot } = await session.invoke({
        stepRef: entry!.ref,
      });
      expect(receipt, JSON.stringify(receipt)).toMatchObject({
        status: 201,
        passed: true,
      });
      expect(snapshot.steps[1]?.url).toBeUndefined();
      await expect(session.invoke({ stepRef: next!.ref })).rejects.toThrow(
        'navigation',
      );
      expect(calls[0]).toBe('POST /agreements');
      expect([...new Set(calls.slice(1))]).toEqual([
        'GET /agreements/agr-remote',
      ]);
    } finally {
      await session.close();
    }
  } finally {
    signal.abort();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
