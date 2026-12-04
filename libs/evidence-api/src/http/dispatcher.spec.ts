import { expect, it } from 'vitest';
import { createFulfillmentRuntime } from '@evidence-poc/evidence-model-core';
import {
  createProcurementModel,
  createPaymentStory,
} from '@evidence-poc/evidence-model-core/testing';
import { buildDeliveryRoutes } from '../delivery/routes.js';
import { weaveHypermedia } from './hateoasWeaver.js';
import { createHttpDispatcher } from './dispatcher.js';

it('binds canonical locations and serves role- and state-specific actions on subsequent reads', () => {
  const document = createProcurementModel();
  const [sign, request, confirm] = createPaymentStory().steps;
  const routes = buildDeliveryRoutes(document);
  const runtime = createFulfillmentRuntime(document, {
    clock: () => sign!.asOf,
    idGenerator: (key, n) => `${key}-${n}`,
  });
  const dispatcher = createHttpDispatcher({
    document,
    routes,
    hypermedia: weaveHypermedia(document, routes),
    runtime,
  });
  const post = (path: string, body: unknown, role: string, id: string) =>
    dispatcher.handle({
      method: 'POST',
      path,
      body,
      headers: { 'x-evidence-role': role },
      injectedInstanceId: id,
    });
  const byPurpose = (purpose: string) =>
    routes.find((r) => r.purpose === purpose)!;
  const path = (template: string) =>
    template.replace(/\{[^{}]+\}/gu, 'contract%20id');
  const signed = post(
    byPurpose('sign').path,
    { quantity: 2 },
    sign!.actorRef,
    'contract id',
  );
  expect(signed.status).toBe(201);
  expect(signed.headers.Location).toContain('contract%20id');
  const requested = post(
    path(byPurpose('request').path),
    { requested_minor_units: 200 },
    request!.actorRef,
    'req',
  );
  expect(requested).toMatchObject({
    status: 201,
    body: { requestState: 'open' },
  });
  const read = (role: string) =>
    dispatcher.handle({
      method: 'GET',
      path: requested.headers.Location!,
      headers: { 'x-evidence-role': role },
    });
  const form = Object.values(
    read(confirm!.actorRef).body._templates as Record<
      string,
      { target: string }
    >,
  )[0]!;
  expect(form.target).not.toContain('{');
  expect(requested.body._templates).toBeUndefined();
  expect(
    post(form.target, { paid_minor_units: 200 }, 'unknown', 'receipt').status,
  ).toBe(403);
  expect(
    post(form.target, { paid_minor_units: 200 }, confirm!.actorRef, 'receipt')
      .status,
  ).toBe(201);
  expect(read(confirm!.actorRef)).toMatchObject({
    body: {
      requestState: 'completed',
      _links: { 'ev:result': { href: expect.stringContaining('receipt') } },
    },
  });
  expect(read(confirm!.actorRef).body._templates).toBeUndefined();
  expect(
    post(form.target, { paid_minor_units: 200 }, confirm!.actorRef, 'another')
      .status,
  ).toBe(409);
});
