import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect } from 'vitest';
import {
  projectAcceptanceTests,
  type SuiteStep,
} from '@evidence/acceptance-compiler';
import { buildDeliveryRoutes } from '@evidence/api';
import { createAcceptanceModel, EXAMPLE_AS_OF } from '@evidence/api/testing';
import {
  createCapabilityModel,
  createPaymentStory,
} from '@evidence/model-core/testing';
import {
  writeDirectoryAtomically,
  initializeWorkspace,
} from '@evidence/model-io';
import { workspaceConfigSchema } from '@evidence/schema';
import {
  buildDelivery,
  releaseFilesOf,
  splitOpenApiContract,
} from '@evidence/api';
import { loadStubFixture } from '../../../tests/support/loadStubFixture.js';
import { prepareStubContract, startContractStubs } from './stubServer.js';
import { parseNavigation } from '../httpNavigation.js';
import { readResponseField as field } from '@evidence/fulfillment';

it.each([false, true])(
  'keeps body and parameter schema scopes independent with resource IDs: %s',
  async (resourceIds) => {
    const model = createAcceptanceModel();
    const delivery = buildDelivery(model);
    const operations = Object.entries(delivery.openapi.paths)
      .flatMap(([path, item]) =>
        item.post ? [{ path, operation: item.post }] : [],
      )
      .slice(0, 2);
    const values = ['3', 3] as const;
    for (const [index, { operation }] of operations.entries()) {
      operation.requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: {
              ...(resourceIds && { $id: 'https://example.invalid/request' }),
              type: 'object',
              required: ['value'],
              properties: {
                value: { type: index === 0 ? 'string' : 'integer' },
              },
            },
          },
        },
      };
      operation.parameters = [
        ...(operation.parameters ?? []),
        {
          in: 'query',
          name: 'limit',
          required: true,
          schema: { type: 'integer' },
        },
      ];
    }
    const prepared = prepareStubContract({
      ...delivery,
      model,
      contextIds: [],
      document: delivery.openapi,
    });
    expect(operations).toHaveLength(2);
    const { backend } = await prepared!.getBackend();
    for (const [index, { path, operation }] of operations.entries()) {
      const request = {
        method: 'POST',
        path: `${path.replace(/\{[^}]+\}/g, 'example')}?limit=1`,
        headers: { 'content-type': 'application/json' },
      };
      expect(
        backend.validateRequest(
          { ...request, body: { value: values[index] } },
          operation.operationId,
        ).valid,
      ).toBe(true);
      expect(
        backend.validateRequest(
          { ...request, body: { value: values[1 - index] } },
          operation.operationId,
        ).valid,
      ).toBe(false);
    }
  },
);

it.each([false, true])(
  'binds tagged writes only when operation, caller role and current inputs match (reversed: %s)',
  async (reversed) => {
    const model = createAcceptanceModel();
    const delivery = buildDelivery(model);
    const [flow] = projectAcceptanceTests(
      model,
      delivery.routes,
      undefined,
      delivery.openapi,
      {
        delivery,
        includeDerivedNegative: false,
      },
    ).flows;
    const [sign, read] = flow!.steps;
    const steps = [
      { ...sign!, ref: 'first', assertions: { '$["id"]': 'first-contract' } },
      { ...sign!, ref: 'second', assertions: { '$["id"]': 'second-contract' } },
      { ...read!, ref: 'read', assertions: { '$["id"]': 'wrong-method' } },
      {
        ...sign!,
        ref: 'wrong-body',
        inputs: { ...sign!.inputs, different: true },
        assertions: { '$["id"]': 'wrong-body' },
      },
    ];
    const [, second] = steps;
    const context = sign!.contextRef;
    const roleOverrides = new Map([['second', 'other-role']]);
    const stubs = await startContractStubs(
      { ...delivery, model, contextIds: [context], document: delivery.openapi },
      { steps: reversed ? steps.toReversed() : steps, domainSeeds: [] },
      new Map(),
      { roleOverrides },
    );
    try {
      const call = async (ref: string) => {
        const res = await fetch(stubs.address(context, sign!.route.path, ''), {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-evidence-role': sign!.actingRoleRef,
            'x-evidence-asof': sign!.asOf,
            'x-evidence-step': ref,
          },
          body: JSON.stringify(sign!.inputs),
        });
        expect(res.status).toBe(201);
        return field(await res.json(), 'id');
      };
      expect(await call(second!.ref)).toBe('first-contract');
      roleOverrides.clear();
      expect(await call(second!.ref)).toBe('second-contract');
      expect(await call('read')).toBe(`${sign!.route.entityKey}-3`);
      expect(await call('wrong-body')).toBe(`${sign!.route.entityKey}-4`);
    } finally {
      await stubs.close();
    }
  },
);

it.each([false, true])(
  'matches the OpenAPI operation for literal and parameter paths (reversed: %s)',
  async (reversed) => {
    const model = createAcceptanceModel();
    const delivery = buildDelivery(model);
    const patterns = [
      '/props/all',
      '/props/{id}',
      '/props/{id}/data',
      '/props/a/{part}',
      '/props/{id}/part.json',
    ];
    const paths = reversed ? patterns.toReversed() : patterns;
    const extraRoutes = paths.map((path, index) => ({
      ...delivery.routes[0]!,
      path,
      operationId: `probe${index}`,
    }));
    const contract = prepareStubContract({
      ...delivery,
      model,
      contextIds: [],
      routes: [...delivery.routes, ...extraRoutes],
      document: {
        ...delivery.openapi,
        paths: {
          ...delivery.openapi.paths,
          ...Object.fromEntries(
            extraRoutes.map(({ operationId, path }) => [
              path,
              {
                get: { operationId, responses: { 200: { description: 'OK' } } },
              },
            ]),
          ),
        },
      },
    });
    const { backend, match } = await contract!.getBackend();
    for (const verb of ['GET', 'POST', 'DELETE', 'HEAD']) {
      for (const base of [
        '/props',
        '/props/all',
        '/props/a',
        '/props/one',
        '/props/a%2Fb',
        '/props/{id}',
      ]) {
        for (const tail of ['', '/', '/data', '/part.json', '/part-json']) {
          const path = base + tail;
          expect(match(verb, path)).toEqual(
            backend.matchOperation({ method: verb, path, headers: {} }),
          );
        }
      }
    }
  },
);

it.for(['private', 'id', 'key', 'kind'] as const)(
  'enforces the write role and applies the %s policy to reads',
  async (selector, { onTestFinished }) => {
    const model = createAcceptanceModel();
    const write = buildDeliveryRoutes(model).find(
      ({ purpose }) => purpose === 'sign',
    )!;
    const context = model.entities.find(({ id }) => id === write.contextRef)!;
    const { delivery: policy } = workspaceConfigSchema.parse({
      delivery: {
        auth: {
          publicReadContexts: selector === 'private' ? [] : [context[selector]],
        },
      },
    });
    const delivery = buildDelivery(model, policy);
    const stubs = await startContractStubs(
      {
        ...delivery,
        model,
        document: delivery.openapi,
        contextIds: [context.id],
      },
      { domainSeeds: [], steps: [] },
    );
    onTestFinished(() => stubs.close());
    const role = model.stories[0]!.steps[0]!.actorRef;
    const sign = (actor?: string) =>
      fetch(stubs.address(context.id, write.path, ''), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-evidence-asof': EXAMPLE_AS_OF,
          ...(actor && { 'x-evidence-role': actor }),
        },
        body: '{}',
      });
    const unauthenticated = await sign();
    expect(unauthenticated.status).toBe(401);
    expect(await unauthenticated.json()).toMatchObject({
      code: 'auth.unauthenticated',
    });
    const created = await sign(role);
    expect(created.status).toBe(201);
    const resource = stubs.address(
      context.id,
      created.headers.get('location')!,
      '',
    );
    const body = await created.json();
    const anonymousRead = await fetch(resource);
    expect(anonymousRead.status).toBe(selector === 'private' ? 401 : 403);
    expect(await anonymousRead.json()).toMatchObject({
      code: selector === 'private' ? 'auth.unauthenticated' : 'role.forbidden',
    });
    const authorizedRead = await fetch(resource, {
      headers: { 'x-evidence-role': role },
    });
    expect(authorizedRead.status).toBe(200);
    expect(await authorizedRead.json()).toMatchObject({
      id: field(body, 'id'),
    });
  },
);

it('handles unscripted HTTP commands in causal order and rechecks guards, roles and closed requests', async () => {
  const document = createAcceptanceModel();
  const [contract, request, receipt] = document.stories[0]!.steps;
  const contextRef = document.rules[0]!.contextRef;
  document.rules.push(
    {
      type: 'rule',
      kind: 'completion',
      id: 'rule.received',
      label: '完成',
      description: '已收到付款确认',
      contextRef,
      trigger: {
        event: 'on_emit',
        subjectRef: receipt!.workObjectRef,
        requestRef: request!.workObjectRef,
      },
      bindings: {},
      expression: 'true',
      resultType: 'bool',
    },
    {
      type: 'rule',
      kind: 'precondition',
      id: 'rule.window',
      label: '窗口',
      description: '订单窗口已关闭',
      contextRef,
      trigger: { event: 'before_emit', subjectRef: request!.workObjectRef },
      bindings: { now: { type: 'timestamp' } },
      expression: 'now < timestamp("2027-01-01T00:00:00Z")',
      resultType: 'bool',
    },
    {
      type: 'rule',
      kind: 'invariant',
      id: 'rule.quantity',
      label: '数量上限',
      description: '单次最多十件',
      contextRef,
      trigger: { event: 'on_emit', subjectRef: request!.workObjectRef },
      bindings: { request: { ref: request!.workObjectRef } },
      expression: 'request.quantity <= 10',
      resultType: 'bool',
    },
  );
  const root = await mkdtemp(path.join(tmpdir(), 'runtime-stub-'));
  try {
    const workspace = await initializeWorkspace(root, document);
    const delivery = buildDelivery(document);
    const routes = delivery.routes;
    const releaseFiles = Object.fromEntries(
      releaseFilesOf(delivery, splitOpenApiContract(delivery.openapi)).map(
        ({ path, content }) => [path, content],
      ),
    );
    await mkdir(workspace.delivery, { recursive: true });

    writeDirectoryAtomically(workspace.release, releaseFiles);
    const contracts = await loadStubFixture(
      root,
      [contextRef],
      document.manifest.id,
    );
    const published = structuredClone(contracts!.document);
    expect(published).toMatchObject({
      openapi: '3.1.0',
      paths: { '/': { get: { operationId: 'getApiRoot' } } },
    });
    const flow = { domainSeeds: [], steps: [] };
    const stubs = await startContractStubs(
      prepareStubContract(contracts),
      flow,
    );
    try {
      const call = (
        url: string,
        role: string,
        body?: Record<string, unknown>,
        clock = EXAMPLE_AS_OF,
      ) =>
        fetch(stubs.address(contextRef, url, ''), {
          method: body ? 'POST' : 'GET',
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'x-evidence-role': role,
            'x-evidence-asof': clock,
          },
          ...(body && { body: JSON.stringify(body) }),
        });
      const create = routes.find(
        (r) => r.purpose === 'sign' && !r.path.includes('{'),
      )!.path;
      const rootResponse = await call('/', contract!.actorRef);
      expect(await rootResponse.json()).toMatchObject({
        _links: { 'service-desc': { href: '/openapi.json' } },
      });
      expect(
        await (await call('/openapi.json', contract!.actorRef)).json(),
      ).toEqual(published);
      for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
        const missing = await fetch(
          stubs.address(contextRef, '/missing-route', ''),
          { method },
        );
        expect(missing.status).toBe(404);
        expect(await missing.json()).toMatchObject({ code: 'route.missing' });
        if (method === 'POST') continue;
        const unsupported = await fetch(stubs.address(contextRef, create, ''), {
          method,
        });
        expect(unsupported.status).toBe(405);
        expect(unsupported.headers.get('allow')).toContain('POST');
        expect(unsupported.headers.get('content-type')).toContain(
          'application/problem+json',
        );
        expect(await unsupported.json()).toMatchObject({
          code: 'route.methodNotAllowed',
        });
      }
      expect(
        (
          await fetch(stubs.address(contextRef, create, ''), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{}',
          })
        ).status,
      ).toBe(401);
      for (const [type, body] of [
        ['application/json', '{'],
        ['application/json', ''],
        ['text/plain', '{}'],
      ]) {
        const response = await fetch(stubs.address(contextRef, create, ''), {
          method: 'POST',
          headers: { 'content-type': type! },
          body,
        });
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({
          code: 'request.malformed',
        });
      }
      for (const body of ['null', 'true', '2', '[]', '"{}"']) {
        const response = await fetch(stubs.address(contextRef, create, ''), {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-evidence-role': contract!.actorRef,
            'x-evidence-asof': EXAMPLE_AS_OF,
          },
          body,
        });
        expect(response.status, body).toBe(422);
        expect(await response.json()).toMatchObject({ code: 'input.invalid' });
      }
      const entrance = routes.find((r) => r.purpose === 'request')!.path;
      const input = {
        quantity: 2,
        unit_price: 7,
        expired_at: request!.values.expired_at,
      };
      expect(
        (
          await call(
            entrance.replace('{contractId}', 'missing'),
            request!.actorRef,
            input,
          )
        ).status,
      ).toBe(404);
      expect(
        await (await call(create, contract!.actorRef, { id: 'hack' })).json(),
      ).toMatchObject({
        status: 422,
        code: 'input.forbiddenField',
        errors: [{ pointer: '/id' }],
      });
      const signed = await call(create, contract!.actorRef, {});
      expect(signed.status).toBe(201);
      const id = field(await signed.json(), 'id');
      if (typeof id !== 'string')
        throw new Error('Missing generated contract ID');
      const open = entrance.replace('{contractId}', id);
      expect((await call(open, contract!.actorRef, input)).status).toBe(403);
      expect(
        await (await call(open, contract!.actorRef, {})).json(),
      ).toMatchObject({ code: 'role.forbidden' });
      expect(
        await (
          await call(open, request!.actorRef, input, '2027-01-02T00:00:00Z')
        ).json(),
      ).toMatchObject({ code: 'guard.rejected', failedRuleRef: 'rule.window' });
      const overLimit = { ...input, quantity: 11 };
      expect(
        await (await call(open, request!.actorRef, overLimit)).json(),
      ).toMatchObject({
        status: 409,
        code: 'invariant.violated',
        failedRuleRef: 'rule.quantity',
      });
      expect(
        await (await call(open, request!.actorRef, { quantity: 11 })).json(),
      ).toMatchObject({
        status: 422,
        code: 'input.invalid',
      });
      expect(
        await (
          await call(open, request!.actorRef, { ...overLimit, id: 'extra' })
        ).json(),
      ).toMatchObject({
        status: 422,
        code: 'input.forbiddenField',
      });
      const opened = await call(open, request!.actorRef, input);
      expect(opened.status).toBe(201);
      const location = opened.headers.get('location')!;
      const read = () =>
        call(location, receipt!.actorRef).then((r) => r.json());
      const ready = await read();
      const navigation = parseNavigation(ready);
      const target = navigation.link('ev:confirm-payment')!.href;
      expect(
        (
          await call(target, receipt!.actorRef, {
            total_amount: 999,
          })
        ).status,
      ).toBe(422);
      const confirmed = await call(target, receipt!.actorRef, {});
      expect(await confirmed.json()).toMatchObject({ total_amount: 14 });
      const closed = await read();
      expect(closed).toMatchObject({ requestState: 'completed' });
      expect(field(closed, '_links')).not.toHaveProperty([
        'ev:confirm-payment',
      ]);
    } finally {
      await stubs.close();
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

it.for([2, 4])(
  'reuses a contract across %i concurrent flows with independent clocks and ledgers',
  async (count, { onTestFinished }) => {
    const model = createAcceptanceModel();
    const delivery = buildDelivery(model);
    const { openapi: document, routes } = delivery;
    const projection = projectAcceptanceTests(
      model,
      routes,
      undefined,
      document,
      {
        delivery,
      },
    );
    const [step] = projection.flows.find(
      ({ origin }) => origin === 'authored',
    )!.steps;
    const contextRef = step!.contextRef;
    const contract = prepareStubContract({
      ...delivery,
      model,
      document,
      contextIds: [contextRef],
    });
    const flows = await Promise.all(
      Array.from({ length: count }, async (_, i) => {
        const asOf = `2026-03-${20 + i}T10:00:00Z`;
        const stubs = await startContractStubs(contract, {
          domainSeeds: [],
          steps: [{ ...step!, asOf }],
        });
        onTestFinished(() => stubs.close());
        const sign = (role = step!.actingRoleRef, body = step!.inputs) =>
          fetch(stubs.address(contextRef, step!.route.path, ''), {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-evidence-role': role,
              'x-evidence-step': step!.ref,
            },
            body: JSON.stringify(body),
          });
        const read = (location: string) =>
          fetch(stubs.address(contextRef, location, ''), {
            headers: { 'x-evidence-role': step!.actingRoleRef },
          });
        return { asOf, stubs, sign, read };
      }),
    );
    const [first, ...others] = flows;
    const signed = await first!.sign();
    expect(signed.status).toBe(201);
    const location = signed.headers.get('location')!;
    expect(await signed.json()).toMatchObject({ signed_at: first!.asOf });
    await Promise.all(
      others.map(async ({ read }) => {
        const response = await read(location);
        expect(response.status).toBe(404);
        await response.body?.cancel();
      }),
    );
    await first!.stubs.close();
    await Promise.all(
      others.map(async ({ sign, read, asOf }) => {
        const [forbidden, invalid] = await Promise.all([
          sign('unknown-role'),
          sign(step!.actingRoleRef, { id: 'unexpected' }),
        ]);
        expect(forbidden.status).toBe(403);
        expect(invalid.status).toBe(422);
        await Promise.all([forbidden.body?.cancel(), invalid.body?.cancel()]);
        const created = await sign();
        expect(created.status).toBe(201);
        expect(created.headers.get('location')).toBe(location);
        expect(await created.json()).toMatchObject({ signed_at: asOf });
        expect(await (await read(location)).json()).toMatchObject({
          signed_at: asOf,
        });
      }),
    );
  },
);

it.for([2, 4])(
  'isolates capability fixtures across %i concurrent stubs and unmatched requests',
  async (count, { onTestFinished }) => {
    const model = createCapabilityModel();
    model.stories = [
      {
        ...createPaymentStory(),
        steps: createPaymentStory().steps.slice(0, 1),
      },
    ];
    const delivery = buildDelivery(model);
    const route = delivery.routes.find(({ purpose }) => purpose === 'sign')!;
    const { contextRef, path } = route;
    const contract = prepareStubContract({
      ...delivery,
      model,
      document: delivery.openapi,
      contextIds: [contextRef],
    });
    const base: SuiteStep = {
      route,
      ref: 'missing',
      contextRef,
      status: 201,
      navigation: { kind: 'entry', path },
      asOf: EXAMPLE_AS_OF,
      actingRoleRef: route.allowedPartyRoleRefs[0]!,
      dependencies: [],
      requiredLinkRels: [],
      inputs: {},
      assertions: {},
      parameters: {},
      captures: {},
    };
    await Promise.all(
      Array.from({ length: count }, async (_, i) => {
        const outputs = { units: i + 1, reference: `pricing-${i}` };
        const stubs = await startContractStubs(contract, {
          domainSeeds: [],
          steps: [
            base,
            {
              ...base,
              ref: 'priced',
              capabilityResults: {
                'role.pricing.assess': { ok: true, outputs },
              },
            },
          ],
        });
        onTestFinished(() => stubs.close());
        const call = (ref: string) =>
          fetch(stubs.address(contextRef, path, ''), {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-evidence-role': base.actingRoleRef,
              'x-evidence-step': ref,
            },
            body: '{}',
          });
        const [created, missing] = await Promise.all([
          call('priced'),
          call('missing'),
        ]);
        expect(created.status).toBe(201);
        expect(await created.json()).toMatchObject({
          quantity: outputs.units,
          assessment: outputs.reference,
        });
        expect(missing.status).toBe(502);
        expect(await missing.json()).toMatchObject({
          code: 'capability.contractViolation',
        });
      }),
    );
  },
);
