import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { it, expect } from 'vitest';
import { buildDeliveryRoutes, writeOutput } from '@evidence-poc/evidence-api';
import {
  createAcceptanceModel,
  EXAMPLE_AS_OF,
} from '@evidence-poc/evidence-api/testing';
import { initializeWorkspace } from '@evidence-poc/evidence-model-io';
import type { SuiteFlow } from '../../compiler/types.js';
import { renderDeliverables } from '../../pipelines/renderDeliverables.js';
import { loadStubContracts } from './loadStubContracts.js';
import { startContractStubs } from './stubServer.js';
import { field, halTemplate } from '../httpNavigation.js';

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
    const release = await renderDeliverables(document, {
      openapi: true,
      tests: false,
      hypermediaFormat: 'hal-forms',
      selection: {
        schemaVersion: '1.0',
        selectedOptionalRouteIds: routes.map((r) => r.id),
      },
    });
    await mkdir(workspace.delivery, { recursive: true });
    writeOutput(workspace.release, release.releaseFiles);
    const contracts = await loadStubContracts(
      root,
      [contextRef],
      document.manifest.id,
      'hal-forms',
    );
    const flow = {
      id: 'probe',
      origin: 'authored',
      domainSeeds: [],
      steps: [],
    } satisfies SuiteFlow;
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
      ).toMatchObject({ code: 'input.forbiddenField' });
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
      const target = halTemplate(ready, 'confirm-payment')!.target;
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
      expect(field(closed, '_templates')).toBeUndefined();

      const fuzz = await startContractStubs(
        contracts,
        flow,
        undefined,
        undefined,
        { defaultTestRole: true },
      );
      try {
        const probe = (body: string, headers: Record<string, string> = {}) =>
          fetch(fuzz.address(contextRef, create, ''), {
            method: 'POST',
            headers: {
              'content-type': 'application/json; charset=utf-8',
              ...headers,
            },
            body,
          });
        expect(
          (await probe('{}', { 'x-evidence-role': 'invalid' })).status,
        ).toBe(403);
        expect((await probe('null')).status).toBe(422);
        expect((await probe('{}')).status).toBe(201);
      } finally {
        await fuzz.close();
      }
    } finally {
      await stubs.close();
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
