import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect } from 'vitest';
import { buildDeliveryRoutes } from '@evidence/api';
import { createAcceptanceModel, EXAMPLE_AS_OF } from '@evidence/api/testing';
import {
  writeDirectoryAtomically,
  initializeWorkspace,
} from '@evidence/model-io';
import {
  buildDelivery,
  releaseFilesOf,
  splitOpenApiContract,
} from '@evidence/api';
import { loadStubContracts } from './loadStubContracts.js';
import { startContractStubs } from './stubServer.js';
import { parseNavigation } from '../httpNavigation.js';
import { readResponseField as field } from '@evidence/fulfillment';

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
  );
  const root = await mkdtemp(path.join(tmpdir(), 'runtime-stub-'));
  try {
    const workspace = await initializeWorkspace(root, document);
    const routes = buildDeliveryRoutes(document);
    const selection = {
      selectedOptionalRouteIds: routes.map(({ id }) => id),
    };
    const delivery = buildDelivery(document, selection);
    const releaseFiles = Object.fromEntries(
      releaseFilesOf(delivery, splitOpenApiContract(delivery.openapi)).map(
        ({ path, content }) => [path, content],
      ),
    );
    await mkdir(workspace.delivery, { recursive: true });
    await writeFile(workspace.deliverySelection, JSON.stringify(selection));
    writeDirectoryAtomically(workspace.release, releaseFiles);
    const contracts = await loadStubContracts(
      root,
      [contextRef],
      document.manifest.id,
    );
    const flow = { domainSeeds: [], steps: [] };
    const stubs = await startContractStubs(contracts, flow);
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
            'content-type': 'application/json',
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
      ).toMatchObject({
        openapi: '3.1.0',
        paths: { '/': { get: { operationId: 'getApiRoot' } } },
      });
      const patch = await fetch(stubs.address(contextRef, create, ''), {
        method: 'PATCH',
      });
      expect(patch.status).toBe(405);
      expect(patch.headers.get('allow')).toContain('POST');
      expect(patch.headers.get('content-type')).toContain(
        'application/problem+json',
      );
      expect(await patch.json()).toMatchObject({
        status: 405,
        code: 'route.methodNotAllowed',
      });
      expect(
        (
          await fetch(stubs.address(contextRef, create, ''), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{}',
          })
        ).status,
      ).toBe(403);
      for (const [type, body] of [
        ['application/json', '{'],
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
      const entrance = routes.find((r) => r.purpose === 'request')!.path;
      const input = { quantity: 2, unit_price: 7 };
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
      const opened = await call(open, request!.actorRef, input);
      expect(opened.status).toBe(201);
      const location = opened.headers.get('location')!;
      const read = () =>
        call(location, receipt!.actorRef).then((r) => r.json());
      const ready = await read();
      const navigation = await parseNavigation(
        ready,
        stubs.address(contextRef, location, ''),
      );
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
