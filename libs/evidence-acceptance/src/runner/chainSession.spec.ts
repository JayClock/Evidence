import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { readModelDirectory } from '@evidence/model-io';
import {
  loadExample,
  loadPaymentFixture,
} from '../../tests/support/fulfillmentExamples.js';
import {
  paymentProfiles,
  startPaymentServer,
} from '../../tests/support/paymentServer.mjs';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { buildDelivery } from '@evidence/api';
import { createAcceptanceModel } from '@evidence/api/testing';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { ChainStoryNotReadyError, startChainSession } from './chainSession.js';
import * as stubServer from './stubs/stubServer.js';
import { modelDailyDeadlines } from '../../tests/support/dailyDeadlines.js';
import { fixtureExecution } from '../../tests/support/renderRunnerFixture.js';

describe('chain session', () => {
  it.each([0, 1, 2, 3])(
    'only starts the compiled prefix of %i steps',
    async (count) => {
      const model = createAcceptanceModel();
      const story = model.stories[0]!;
      const gap = story.steps[count];
      if (gap) delete gap.asOf;
      const delivery = buildDelivery(model);
      const { routes, openapi } = delivery;
      const projection = projectAcceptanceTests(
        model,
        routes,
        story.id,
        openapi,
        {
          delivery,
        },
      );
      expect(projection.storyReadiness[0]?.compiledPrefixLength).toBe(count);
      const session = startChainSession(
        projection,
        {
          ...delivery,
          model,
          document: openapi,
          contextIds: [...new Set(routes.map(({ contextRef }) => contextRef))],
        },
        story.id,
        { mode: 'stub' },
        new AbortController().signal,
      );
      if (count === 0) {
        await expect(session).rejects.toBeInstanceOf(ChainStoryNotReadyError);
        await expect(session).rejects.toMatchObject({
          code: 'CHAIN_STORY_NOT_READY',
          flowId: story.id,
        });
        return;
      }
      const running = await session;
      try {
        const refs = running.snapshot().steps.map(({ ref }) => ref);
        const authored = story.steps.map(({ id }) => `${story.id}#${id}`);
        expect(refs.filter((ref) => authored.includes(ref))).toEqual(
          authored.slice(0, count),
        );
        expect(refs).toEqual(
          projection.flows
            .find(({ id, origin }) => id === story.id && origin === 'authored')!
            .steps.map(({ ref }) => ref),
        );
      } finally {
        await running.close();
      }
    },
  );

  it('walks real affordances, isolates a negative case and resets captures', async () => {
    const model = createAcceptanceModel();
    modelDailyDeadlines(model);
    const delivery = buildDelivery(model);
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

it('keeps a lost response after sibling POSTs finish in a four-way singleton race', async () => {
  const {
    document: model,
    projection,
    snapshot: delivery,
  } = await loadPaymentFixture();
  const server = await startPaymentServer('none', {
    strictAuth: true,
    idempotency: true,
  });
  onTestFinished(server.close);
  const stepRef = 'payment#confirmed';
  const race = projection.flows.find(
    ({ derivation }) =>
      derivation?.rule === 'concurrency.singleton_race' &&
      derivation.sourceStepRef === stepRef,
  );
  if (!race) throw Error('Missing procurement singleton race');
  const session = await startChainSession(
    projection,
    {
      ...delivery,
      model,
      document: delivery.openapi,
      contextIds: [
        ...new Set(delivery.routes.map(({ contextRef }) => contextRef)),
      ],
    },
    'payment',
    { mode: 'backend', baseUrl: server.url },
    new AbortController().signal,
    async () => JSON.stringify(paymentProfiles()),
  );
  const request = globalThis.fetch;
  const replies: Promise<void>[] = [];
  const statuses: number[] = [];
  const fetchSpy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (url, init) => {
      const response = await request(url, init);
      if (init?.method !== 'POST' || !response.url.endsWith('/confirmation'))
        return response;
      statuses.push(response.status);
      const body = response.arrayBuffer().then(() => undefined);
      replies.push(body);
      if (replies.length < 4) {
        await body;
        return new Response(null, {
          status: response.status,
          headers: response.headers,
        });
      }
      // Deliver the transport error only after all three competing responses.
      await Promise.all(replies);
      throw Error('last payment response lost');
    });
  try {
    const { receipt } = await session.invoke({ stepRef, caseId: race.id });
    expect(replies).toHaveLength(4);
    expect(statuses.sort()).toEqual([201, 409, 409, 409]);
    expect(
      server.calls.filter(
        ({ method, path }) =>
          method === 'POST' && path.endsWith('/confirmation'),
      ),
    ).toHaveLength(4);
    expect(receipt).toMatchObject({
      errored: true,
      flow: race.id,
      failureDetails: expect.stringMatching(
        /^HTTP POST failed for .*\/confirmation$/,
      ),
      resultUnknown: true,
    });
  } finally {
    fetchSpy.mockRestore();
    await session.close();
  }
});

it.each([false, true])(
  'discovers signing in the resource owner context with reversed routes: %s',
  async (reverse) => {
    const { document: model } = await loadExample('commodity-rfp');
    const delivery = buildDelivery(model);
    const { routes, openapi } = delivery;
    const projection = projectAcceptanceTests(
      model,
      routes,
      undefined,
      openapi,
      {
        delivery,
      },
    );
    const flow = projection.flows.find(
      ({ id }) => id === 'order-from-quotation',
    )!;
    const writes = flow.steps.filter(({ route }) => route.method === 'POST');
    expect(writes.map(({ ref }) => ref.split('#')[1])).toEqual([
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
    const [, quote, sign, bill] = writes;
    expect(sign!.navigation).toEqual({
      kind: 'follow-hal',
      fromStepRef: `${sign!.ref}#discover`,
      rel: 'ev:sign-commodity-order',
    });
    expect(
      flow.steps.find(({ ref }) => ref === `${sign!.ref}#discover`),
    ).toMatchObject({
      navigation: { kind: 'follow-location', fromStepRef: quote!.ref },
      actingRoleRef: sign!.actingRoleRef,
    });
    expect(sign!.contextRef).toBe(quote!.contextRef);
    expect(sign!.contextRef).not.toBe(bill!.contextRef);
    const session = await startChainSession(
      projection,
      {
        ...delivery,
        model,
        document: openapi,
        routes: reverse ? [...routes].reverse() : routes,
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
        expect(receipt, JSON.stringify(receipt)).toMatchObject({
          passed: true,
        });
      }
    } finally {
      await session.close();
    }
  },
);

it('discovers a revised proposal from the same RFP once the first proposal passes', async () => {
  const { document: model } = await readModelDirectory(
    fileURLToPath(
      new URL(
        '../../../evidence-model-core/tests/fixtures/acceptance/home-renovation/.evidence/model',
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
    const [preflight, brief, discovery, first, rediscovery, revised] =
      session.snapshot().steps;
    expect(
      (await session.invoke({ stepRef: preflight!.ref })).receipt.passed,
    ).toBe(true);
    expect(rediscovery).toMatchObject({
      ref: 'custom-design-custom-design-bidding#revised-design#discover',
      dependencies: expect.arrayContaining([brief!.ref, first!.ref]),
      navigation: { kind: 'follow-location', fromStepRef: brief!.ref },
    });
    expect(revised).toMatchObject({
      ref: 'custom-design-custom-design-bidding#revised-design',
      navigation: {
        kind: 'follow-hal',
        fromStepRef: rediscovery!.ref,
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
    expect(afterBrief.steps[2]?.url).toBeDefined();
    expect(afterBrief.steps[3]?.url).toBeUndefined();
    // Regression for c229e253f. Link discovery follows successful dependencies.
    for (const step of [first, rediscovery, revised])
      await expect(session.invoke({ stepRef: step!.ref })).rejects.toThrow(
        'Step has no valid upstream navigation.',
      );
    expect(
      (await session.invoke({ stepRef: discovery!.ref })).receipt.passed,
    ).toBe(true);

    const { receipt: firstReceipt, snapshot: afterFirst } =
      await session.invoke({ stepRef: first!.ref });
    expect(firstReceipt, JSON.stringify(firstReceipt)).toMatchObject({
      passed: true,
    });
    expect(afterFirst.steps[4]?.url).toBe(
      briefReceipt.body &&
        new URL(
          (
            briefReceipt.body as { _links: { self: { href: string } } }
          )._links.self.href,
          briefReceipt.url,
        ).href,
    );
    await expect(session.invoke({ stepRef: revised!.ref })).rejects.toThrow(
      'Step has no valid upstream navigation.',
    );
    expect(
      (await session.invoke({ stepRef: rediscovery!.ref })).receipt.passed,
    ).toBe(true);

    const { receipt, snapshot } = await session.invoke({
      stepRef: revised!.ref,
    });
    expect(receipt, JSON.stringify(receipt)).toMatchObject({
      passed: true,
      status: 201,
    });
    expect(snapshot.steps[6]?.url).toMatch(
      /\/designs\/custom-design-revised-design$/,
    );
    for (const { ref } of snapshot.steps.slice(6)) {
      const { receipt: result } = await session.invoke({ stepRef: ref });
      expect(result, JSON.stringify(result)).toMatchObject({ passed: true });
    }
  } finally {
    await session.close();
  }
});

it.each([
  ['opening replacement', true],
  ['retiring old stub', true],
  ['opening replacement', false],
  ['retiring old stub', false],
] as const)(
  'closes both stubs when stopped while %s (external abort: %s)',
  async (phase, abortExternally) => {
    const model = createAcceptanceModel();
    modelDailyDeadlines(model);
    const delivery = buildDelivery(model);
    const { routes, openapi } = delivery;
    const projection = projectAcceptanceTests(
      model,
      routes,
      undefined,
      openapi,
      {
        delivery,
      },
    );
    const flow = projection.flows.find(({ origin }) => origin === 'authored')!;
    const abort = new AbortController();
    const { promise: paused, resolve: notifyPaused } =
      Promise.withResolvers<void>();
    const { promise: resume, resolve: finishPhase } =
      Promise.withResolvers<void>();
    const pause = async () => {
      notifyPaused();
      await resume;
    };
    const start = stubServer.startContractStubs;
    const closedOriginal = vi.fn();
    const closedReplacement = vi.fn();
    let cleanupReplacement: (() => Promise<void>) | undefined;
    const spy = vi
      .spyOn(stubServer, 'startContractStubs')
      .mockImplementationOnce(async (...args) => {
        const stub = await start(...args);
        return {
          ...stub,
          async close() {
            if (phase === 'retiring old stub') await pause();
            await stub.close();
            closedOriginal();
          },
        };
      })
      .mockImplementationOnce(async (...args) => {
        const stub = await start(...args);
        cleanupReplacement = stub.close;
        if (phase === 'opening replacement') await pause();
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
        await paused;
        if (abortExternally) abort.abort();
        await session.close();
        expect(closedReplacement).toHaveBeenCalledTimes(
          phase === 'retiring old stub' ? 1 : 0,
        );
      } finally {
        finishPhase();
        await reset;
      }
      expect(closedOriginal).toHaveBeenCalledOnce();
      expect(closedReplacement).toHaveBeenCalledOnce();
    } finally {
      spy.mockRestore();
      await cleanupReplacement?.();
    }
  },
);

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
  const delivery = buildDelivery(model);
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
    await session.invoke({ stepRef: refs[1]! });
    const { receipt, snapshot } = await session.invoke({ stepRef: refs[2]! });
    expect(receipt, JSON.stringify(receipt)).toMatchObject({
      status: 202,
      passed: true,
    });
    expect(snapshot.steps[3]).toMatchObject({
      callback: true,
      navigation: { kind: 'entry' },
      url: expect.any(String),
    });
    const result = await session.invoke({ stepRef: refs[3]! });
    expect(result.receipt, JSON.stringify(result.receipt)).toMatchObject({
      status: 201,
      passed: true,
    });
  } finally {
    await session.close();
  }
});

it.each(['', '/gateway', '/services/contracts'])(
  'routes to a mapped backend at prefix %j and leaves an out-of-origin affordance locked',
  async (prefix) => {
    const model = createAcceptanceModel();
    modelDailyDeadlines(model);
    const delivery = buildDelivery(model);
    const { routes, openapi } = delivery;
    const projection = projectAcceptanceTests(
      model,
      routes,
      undefined,
      openapi,
      {
        delivery,
        execution: fixtureExecution,
      },
    );
    const flow = projection.flows.find(({ origin }) => origin === 'authored')!;
    const context = flow.steps[0]!.contextRef;
    const calls: string[] = [];
    const server = createServer((request, response) => {
      calls.push(`${request.method} ${request.url}`);
      const reading = request.method === 'GET';
      response.writeHead(reading ? 200 : 201, {
        'content-type': 'application/hal+json',
        ...(reading
          ? {
              'cache-control': 'private, no-cache',
              vary: 'authorization, accept, x-evidence-role',
              etag: 'W/"contract"',
            }
          : { location: `${prefix}/agreements/agr-remote` }),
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
            self: { href: `${prefix}/agreements/agr-remote` },
            collection: { href: `${prefix}/agreements` },
            'ev:child-payments': {
              href: `${prefix}/agreements/agr-remote/payments`,
            },
            ...(reading && {
              'ev:request-payment': {
                href: 'http://127.0.0.1:1/agreements/agr-remote/payments',
              },
            }),
          },
        }),
      );
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const backend = `http://127.0.0.1:${(server.address() as AddressInfo).port}${prefix}`;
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
        async (origins, roles) => {
          expect(origins).toEqual([new URL(backend).origin]);
          expect(roles).toContain(flow.steps[0]?.actingRoleRef);
          return '';
        },
      );
      try {
        const [entry, discovery, next] = session.snapshot().steps;
        expect(calls).toEqual([]);
        expect(entry?.url).toBe(`${backend}/agreements`);
        const { receipt, snapshot } = await session.invoke({
          stepRef: entry!.ref,
        });
        expect(receipt, JSON.stringify(receipt)).toMatchObject({
          status: 201,
          passed: true,
        });
        expect(snapshot.steps[1]?.url).toBe(`${backend}/agreements/agr-remote`);
        const observed = (await session.invoke({ stepRef: discovery!.ref }))
          .receipt;
        expect(observed.passed, JSON.stringify(observed)).toBe(true);
        await expect(session.invoke({ stepRef: next!.ref })).rejects.toThrow(
          'navigation',
        );
        expect(calls).toEqual([
          `POST ${prefix}/agreements`,
          `GET ${prefix}/agreements/agr-remote`,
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
  },
);
