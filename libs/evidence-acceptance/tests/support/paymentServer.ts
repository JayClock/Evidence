import { randomUUID } from 'node:crypto';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  EVIDENCE_CURIE,
  HAL_MEDIA_TYPE,
  fieldProblem,
  problemBody,
  PROBLEM_MEDIA_TYPE,
} from '@evidence/api/delivery';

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
    relativeContractLocation = false,
    seededAgreement,
  }: {
    split?: boolean;
    asynchronous?: boolean;
    templatedResult?: boolean;
    relativeContractLocation?: boolean;
    seededAgreement?: { id: string; signed_at: string };
  } = {},
): Promise<T> {
  const mediaType = HAL_MEDIA_TYPE;
  const agreements = new Map<string, object>();
  if (seededAgreement)
    agreements.set(`/agreements/${seededAgreement.id}`, seededAgreement);
  const inquiries = new Map<string, object>();
  const quotations = new Map<string, { value: object; inquiry: string }>();
  const signedFrom = new Map<string, string>();
  if (seededAgreement)
    signedFrom.set(`/agreements/${seededAgreement.id}`, '/quotations/offered');
  const receiptLinks = new Map<string, Record<string, unknown>>();
  const payments = new Map<
    string,
    { value: object; contract: string; total: number; result?: string }
  >();
  const results = new Map<string, object>();
  let sourcingUrl = '';
  let procurementUrl = '';
  const buyer = '68efe1ca-1d31-507a-a39a-f8edbd4afa1a';
  const confirmer = '30a2ee1f-84fe-5db7-ac65-7756fceccf88';
  const inquirer = '986bcdc0-f51d-533f-9459-786c2c857b0b';
  const proposer = '33e90670-3390-56f3-bfa9-775e1bd5086d';
  const signAction = (quotation: string) => ({
    'sign-agreement': `${sourcingUrl}${quotation}/agreements`,
  });
  const paymentAction = (agreement: string) => ({
    'request-payment': `${procurementUrl}${agreement}/payments`,
  });
  const handler: RequestListener = async (req, res) => {
    const url = req.url!;
    const role = req.headers['x-evidence-role'];
    const agreementLinks = (agreement: string) => ({
      collection: { href: '/agreements' },
      'ev:child-payments': { href: `${agreement}/payments` },
      ...(signedFrom.has(agreement) && {
        'ev:proposal': { href: signedFrom.get(agreement) },
      }),
    });
    const inquiryLinks = (inquiry: string) => ({
      collection: { href: '/inquiries' },
      'ev:proposals': { href: `${inquiry}/quotations` },
    });
    const reply = (status: number, body: object) =>
      res
        .writeHead(status, {
          'content-type': status < 400 ? mediaType : PROBLEM_MEDIA_TYPE,
          ...(req.method === 'GET' &&
            status === 200 && {
              'cache-control': 'private, no-cache',
              vary: 'authorization, accept, x-evidence-role',
              etag: 'W/"payment-fixture"',
            }),
        })
        .end(
          JSON.stringify(
            status === 404
              ? problemBody(status, 'resource.missing', url)
              : body,
          ),
        );
    const forbidden = (name: string) => {
      const problem = problemBody(422, 'input.forbiddenField', url, {
        errors: [fieldProblem(name, 'input.forbiddenField')],
      });
      if (fault === 'wrong-problem-type')
        problem.type = 'urn:b0:wrong-problem-type';
      if (fault === 'missing-problem-type')
        return reply(422, { ...problem, type: undefined });
      return reply(422, problem);
    };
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
          start: { href: '/' },
          curies: [EVIDENCE_CURIE],
          ...links,
          ...Object.fromEntries(
            actions.map(([key, target]) => [`ev:${key}`, { href: target }]),
          ),
        },
      };
    };
    const created = (
      href: string,
      body: object,
      commands = {},
      status = 201,
      links = {},
    ) => {
      res.setHeader('location', href);
      reply(
        status,
        representation(href, body, commands, {
          ...links,
          ...(status === 202 && { status: { href } }),
        }),
      );
    };
    if (req.method === 'GET') {
      if (req.headers['if-none-match'] === 'W/"payment-fixture"') {
        res.writeHead(304, { etag: 'W/"payment-fixture"' }).end();
        return;
      }
      if (url.startsWith('/quotations/') && url.endsWith('/agreements')) {
        const href = [...signedFrom].find(
          ([, from]) => from + '/agreements' === url,
        )?.[0];
        if (!href) {
          reply(404, {});
          return;
        }
        reply(200, representation(href, { id: href.split('/').at(-1) }));
        return;
      }
      if (
        url === '/inquiries' ||
        url.endsWith('/quotations') ||
        url.endsWith('/agreements') ||
        url.endsWith('/payments')
      ) {
        const collection = url.split('/').at(-1)!;
        const items =
          collection === 'inquiries'
            ? [...inquiries].map(([href, data]) =>
                representation(href, data, {}, inquiryLinks(href)),
              )
            : collection === 'quotations'
              ? [...quotations]
                  .filter(([, q]) => q.inquiry + '/quotations' === url)
                  .map(([href, data]) =>
                    representation(
                      href,
                      data.value,
                      {},
                      { 'ev:rfp': { href: data.inquiry } },
                    ),
                  )
              : collection === 'agreements'
                ? [...agreements]
                    .filter(
                      ([href]) =>
                        url === '/agreements' ||
                        signedFrom.get(href) + '/agreements' === url,
                    )
                    .map(([href, data]) =>
                      representation(
                        href,
                        url === '/agreements'
                          ? data
                          : { id: href.split('/').at(-1) },
                        {},
                        agreementLinks(href),
                      ),
                    )
                : [...payments]
                    .filter(([, p]) => p.contract + '/payments' === url)
                    .map(([href, p]) =>
                      representation(
                        href,
                        {
                          ...p.value,
                          requestState: p.result ? 'completed' : 'open',
                        },
                        {},
                        { 'ev:contract': { href: p.contract } },
                      ),
                    );
        reply(
          200,
          representation(
            url,
            {
              _embedded: { ['ev:' + collection]: items },
              limit: 20,
              offset: 0,
              total: items.length,
            },
            {},
            {
              first: { href: `${url}?limit=20&offset=0` },
              last: { href: `${url}?limit=20&offset=0` },
              search: { href: `${url}{?offset,limit}`, templated: true },
            },
          ),
        );
        return;
      }
      if (url.endsWith('/confirmation')) {
        const result = payments.get(
          url.slice(0, -'/confirmation'.length),
        )?.result;
        if (result) {
          reply(
            200,
            representation(
              result,
              results.get(result)!,
              {},
              receiptLinks.get(result),
            ),
          );
          return;
        }
      }
      const payment = payments.get(url);
      if (payment) {
        reply(
          200,
          representation(
            url,
            {
              ...payment.value,
              requestState: payment.result ? 'completed' : 'open',
            },
            !payment.result && role === confirmer && fault !== 'missing-action'
              ? { 'confirm-payment': `${url}/confirmation` }
              : {},
            {
              'ev:contract': { href: payment.contract },
              ...(payment.result && {
                'ev:confirmations': [{ href: `${url}/confirmation` }],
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
      } else if (inquiries.has(url))
        reply(
          200,
          representation(
            url,
            inquiries.get(url)!,
            role === proposer
              ? { 'propose-quotation': `${url}/quotations` }
              : {},
            inquiryLinks(url),
          ),
        );
      else if (quotations.has(url)) {
        const quote = quotations.get(url)!;
        reply(
          200,
          representation(
            url,
            quote.value,
            role === inquirer ? signAction(url) : {},
            { 'ev:rfp': { href: quote.inquiry } },
          ),
        );
      } else if (agreements.has(url))
        reply(
          200,
          representation(
            url,
            agreements.get(url)!,
            role === buyer ? paymentAction(url) : {},
            agreementLinks(url),
          ),
        );
      else if (results.has(url))
        reply(
          200,
          representation(url, results.get(url)!, {}, receiptLinks.get(url)),
        );
      else reply(404, {});
      return;
    }
    if (req.method !== 'POST') {
      reply(404, {});
      return;
    }
    const body = await payload(req);
    if (Object.hasOwn(body, 'id')) {
      forbidden('id');
      return;
    }
    const id = `r${randomUUID()}`;
    const clock = String(req.headers['x-evidence-asof']);
    const expiry = new Date(Date.parse(clock) + 86400000)
      .toISOString()
      .replace('.000Z', 'Z');
    const [, collection, resource, action, child] = url.split('/');
    if (collection === 'inquiries' && !resource) {
      const href = `/inquiries/${id}`;
      const value = { ...body, id, started_at: clock, expired_at: expiry };
      inquiries.set(href, value);
      created(href, value, {}, 201, inquiryLinks(href));
    } else if (
      collection === 'inquiries' &&
      action === 'quotations' &&
      inquiries.has(`/inquiries/${resource}`) &&
      !child
    ) {
      const href = `/quotations/${id}`;
      const value = { ...body, id, started_at: clock, expired_at: expiry };
      const inquiry = `/inquiries/${resource}`;
      quotations.set(href, { value, inquiry });
      created(href, value, {}, 201, { 'ev:rfp': { href: inquiry } });
    } else if (
      (collection === 'agreements' && !resource) ||
      (collection === 'quotations' && action === 'agreements' && !child)
    ) {
      const href = `/agreements/${id}`;
      const value = {
        id,
        signed_at: fault === 'clock' ? '2000-01-01T00:00:00Z' : clock,
        ...(fault === 'extra-field' && { extra: true }),
      };
      agreements.set(href, value);
      if (collection === 'quotations')
        signedFrom.set(href, `/quotations/${resource}`);
      created(
        relativeContractLocation ? href : procurementUrl + href,
        value,
        role === buyer ? paymentAction(href) : {},
        201,
        agreementLinks(href),
      );
    } else if (
      collection === 'agreements' &&
      agreements.has(`/agreements/${resource}`) &&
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
        { ...value, requestState: 'open' },
        fault === 'leaked-action'
          ? { 'confirm-payment': `${href}/confirmation` }
          : {},
        asynchronous ? 202 : 201,
        { 'ev:contract': { href: `/agreements/${resource}` } },
      );
    } else if (
      collection === 'payment-requests' &&
      action === 'confirmation' &&
      !child &&
      payments.has(`/payment-requests/${resource}`)
    ) {
      if ('total_amount' in body && fault !== 'accept-derived') {
        forbidden('total_amount');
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
      const links = {
        'ev:contract': { href: payment.contract },
        'ev:request': [{ href: `/payment-requests/${resource}` }],
      };
      receiptLinks.set(href, links);
      created(href, value, {}, 201, links);
    } else reply(404, {});
  };
  const isSourcing = (url: string) =>
    url.startsWith('/inquiries') || url.startsWith('/quotations/');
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
    sourcingUrl = sourcing.url;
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
