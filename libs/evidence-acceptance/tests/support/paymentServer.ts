import { randomUUID } from 'node:crypto';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  EVIDENCE_CURIE,
  HYPERMEDIA_MEDIA_TYPES,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api/delivery';

async function listen(handler: RequestListener) {
  const server = createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close() {
      server.closeAllConnections();
      return new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

async function payload(request: Parameters<RequestListener>[0]) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString());
}

export async function withPaymentServer<T>(
  fault: string,
  run: (
    host: string,
    services: { sourcing: string; procurement: string },
  ) => Promise<T>,
  {
    split = false,
    asynchronous = false,
    templatedResult = false,
    hypermediaFormat = 'hal',
  }: {
    split?: boolean;
    asynchronous?: boolean;
    templatedResult?: boolean;
    hypermediaFormat?: HypermediaFormat;
  } = {},
): Promise<T> {
  const mediaType = HYPERMEDIA_MEDIA_TYPES[hypermediaFormat];
  const agreements = new Set<string>();
  const inquiries = new Set<string>();
  const payments = new Map<
    string,
    { value: object; contract: string; total: number; result?: string }
  >();
  const results = new Map<string, object>();
  let procurementUrl = '';
  const handler: RequestListener = async (req, res) => {
    const url = req.url!;
    const reply = (status: number, body: object) =>
      res
        .writeHead(status, {
          'content-type': status < 400 ? mediaType : 'application/json',
          ...(req.method === 'GET' &&
            status === 200 && {
              'cache-control': 'private, no-cache',
              vary: 'authorization, accept, x-evidence-role',
              etag: 'W/"payment-fixture"',
            }),
        })
        .end(JSON.stringify(body));
    const representation = (
      href: string,
      body: object,
      commands: Record<string, string> = {},
      links = {},
    ) => {
      const actions = Object.entries(commands);
      return {
        ...body,
        _links: {
          self: { href },
          curies: [EVIDENCE_CURIE],
          ...links,
          ...(hypermediaFormat === 'hal' &&
            Object.fromEntries(
              actions.map(([key, target]) => [`ev:${key}`, { href: target }]),
            )),
        },
        ...(hypermediaFormat === 'hal-forms' &&
          actions.length > 0 && {
            _templates: Object.fromEntries(
              actions.map(([key, target]) => [
                key,
                {
                  title: key,
                  method: 'POST',
                  target,
                  contentType: 'application/json',
                  properties: [],
                },
              ]),
            ),
          }),
      };
    };
    const created = (
      href: string,
      body: object,
      commands = {},
      status = 201,
    ) => {
      res.setHeader('location', href);
      reply(status, representation(href, body, commands));
    };
    if (req.method === 'GET') {
      const payment = payments.get(url);
      if (payment) {
        reply(
          200,
          representation(
            url,
            payment.value,
            payment.result ? {} : { 'confirm-payment': `${url}/confirmation` },
            {
              'ev:contract': { href: payment.contract },
              ...(payment.result && {
                'ev:result': {
                  name: 'confirmation.payment',
                  ...(templatedResult
                    ? {
                        href: '/payment-confirmations/{paymentConfirmationId}',
                        templated: true,
                      }
                    : { href: payment.result }),
                },
              }),
            },
          ),
        );
      } else if (results.has(url))
        reply(200, representation(url, results.get(url)!));
      else reply(404, {});
      return;
    }
    if (req.method !== 'POST') {
      reply(404, {});
      return;
    }
    const body = await payload(req);
    if (Object.hasOwn(body, 'id')) {
      reply(422, { code: 'input.forbiddenField', error: 'INVALID_INPUT' });
      return;
    }
    const id = `r${randomUUID()}`;
    const clock = String(req.headers['x-evidence-asof']);
    const expiry = new Date(Date.parse(clock) + 86400000)
      .toISOString()
      .replace('.000Z', 'Z');
    const [, collection, resource, action, child] = url.split('/');
    if (collection === 'inquiries' && !resource) {
      inquiries.add(id);
      const href = `/inquiries/${id}`;
      created(
        href,
        { ...body, id, started_at: clock, expired_at: expiry },
        {
          'propose-quotation': `${href}/quotations`,
        },
      );
    } else if (
      collection === 'inquiries' &&
      action === 'quotations' &&
      inquiries.has(resource!) &&
      !child
    ) {
      const href = `/quotations/${id}`;
      created(
        href,
        { ...body, id, started_at: clock, expired_at: expiry },
        {
          'sign-agreement': `${procurementUrl}${href}/agreements`,
        },
      );
    } else if (
      (collection === 'agreements' && !resource) ||
      (collection === 'quotations' && action === 'agreements' && !child)
    ) {
      agreements.add(id);
      created(
        '/agreements/' + id,
        {
          id,
          signed_at: fault === 'clock' ? '2000-01-01T00:00:00Z' : clock,
          ...(fault === 'extra-field' && { extra: true }),
        },
        { 'request-payment': `/agreements/${id}/payments` },
      );
    } else if (
      collection === 'agreements' &&
      agreements.has(resource!) &&
      action === 'payments' &&
      !child
    ) {
      const href = `/payment-requests/${id}`;
      const value = { ...body, id, started_at: clock, expired_at: expiry };
      payments.set(href, {
        value,
        contract: `/agreements/${resource}`,
        total: body.quantity * body.unit_price,
      });
      created(
        href,
        value,
        { 'confirm-payment': `${href}/confirmation` },
        asynchronous ? 202 : 201,
      );
    } else if (
      collection === 'payment-requests' &&
      action === 'confirmation' &&
      !child &&
      payments.has(`/payment-requests/${resource}`)
    ) {
      if ('total_amount' in body && fault !== 'accept-derived') {
        reply(422, { code: 'input.forbiddenField', error: 'INVALID_INPUT' });
        return;
      }
      const payment = payments.get(`/payment-requests/${resource}`)!;
      const value = {
        id,
        confirmed_at: clock,
        total_amount: payment.total + (fault === 'amount' ? 1 : 0),
      };
      const href = `/payment-confirmations/${id}`;
      payment.result = href;
      results.set(href, value);
      created(href, value);
    } else reply(404, {});
  };
  const isSourcing = (url: string) =>
    url.startsWith('/inquiries') ||
    (url.startsWith('/quotations/') && !url.endsWith('/agreements'));
  const backends = [];
  try {
    if (!split) {
      const app = await listen(handler);
      backends.push(app);
      return await run(app.url, { sourcing: app.url, procurement: app.url });
    }
    const sourcing = await listen((req, res) =>
      isSourcing(req.url!) ? handler(req, res) : res.writeHead(404).end(),
    );
    backends.push(sourcing);
    const procurement = await listen((req, res) =>
      !isSourcing(req.url!) ? handler(req, res) : res.writeHead(404).end(),
    );
    backends.push(procurement);
    procurementUrl = procurement.url;
    const gateway = await listen(async (req, res) => {
      const upstream = isSourcing(req.url!) ? sourcing.url : procurement.url;
      const headers = new Headers();
      for (const name of [
        'accept',
        'content-type',
        'x-evidence-role',
        'x-evidence-asof',
      ]) {
        const value = req.headers[name];
        if (typeof value === 'string') headers.set(name, value);
      }
      const response = await fetch(upstream + req.url, {
        method: req.method,
        headers,
        ...(req.method === 'POST' && {
          body: JSON.stringify(await payload(req)),
        }),
      });
      res
        .writeHead(response.status, Object.fromEntries(response.headers))
        .end(await response.text());
    });
    backends.push(gateway);
    return await run(gateway.url, {
      sourcing: sourcing.url,
      procurement: procurement.url,
    });
  } finally {
    await Promise.all(backends.map((server) => server.close()));
  }
}
