import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { json } from 'node:stream/consumers';

const buyer = '68efe1ca-1d31-507a-a39a-f8edbd4afa1a';
const confirmer = '30a2ee1f-84fe-5db7-ac65-7756fceccf88';
const inquirer = '986bcdc0-f51d-533f-9459-786c2c857b0b';
const proposer = '33e90670-3390-56f3-bfa9-775e1bd5086d';
const roles = [buyer, confirmer, inquirer, proposer];
const curie = {
  name: 'ev',
  href: 'https://evidence.local/rels/{rel}',
  templated: true,
};
const day = 86400000;
const titles = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Content',
};

export function paymentProfiles() {
  const profiles = (tenant) =>
    Object.fromEntries(
      roles.map((role) => [role, { actor: `fixture-${tenant}:${role}` }]),
    );
  return { primary: profiles('a'), foreign: profiles('b') };
}

async function listen(handler) {
  const server = createServer((req, res) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch((error) => res.destroy(error));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  };
}

const link = (href) => ({ href });
const representation = (href, body, links = {}) => ({
  ...body,
  _links: { self: link(href), start: link('/'), curies: [curie], ...links },
});
const isSourcing = (url) =>
  url.startsWith('/inquiries') || url.startsWith('/quotations/');
const iso = (time) => new Date(time).toISOString().replace('.000Z', 'Z');
const ids = (href) => href.split('/').at(-1);

export async function startPaymentServer(
  fault,
  {
    split = false,
    asynchronous = false,
    templatedResult = false,
    relativeContractLocation = false,
    seededAgreement,
    strictAuth = false,
    idempotency = false,
    change,
  } = {},
) {
  const calls = [];
  const injected = [];
  const inquiries = new Map();
  const quotations = new Map();
  const agreements = new Map();
  const payments = new Map();
  const results = new Map();
  const replays = new Map();
  if (seededAgreement) {
    agreements.set(`/agreements/${seededAgreement.id}`, {
      value: seededAgreement,
      quotation: '/quotations/offered',
      tenant: 'a',
    });
  }
  let sourcingUrl = '';
  let procurementUrl = '';
  const agreementLinks = (href, agreement) => ({
    collection: link('/agreements'),
    'ev:child-payments': link(`${href}/payments`),
    ...(agreement.quotation && { 'ev:proposal': link(agreement.quotation) }),
  });
  const inquiryLinks = (href) => ({
    collection: link('/inquiries'),
    'ev:proposals': link(`${href}/quotations`),
  });
  const paymentValue = ({ value, result }) => ({
    ...value,
    requestState: result ? 'completed' : 'open',
  });
  const receiptLinks = (paymentPath, payment) => ({
    'ev:contract': link(payment.contract),
    'ev:request': [link(paymentPath)],
  });

  const handler = async (req, res) => {
    const call = { method: req.method, path: req.url };
    calls.push(call);
    const { pathname: url, searchParams } = new URL(
      req.url,
      'http://127.0.0.1',
    );
    const role = req.headers['x-evidence-role'];
    const actor = req.headers['x-evidence-actor'];
    const [, collection, resource, action, ...rest] = url.split('/');
    let tenant = 'a';

    function send(status, body, headers) {
      if (change) {
        const altered = change(call, status, Buffer.from(body ?? ''));
        if (altered !== undefined) injected.push(call);
        if (altered === null) return res.destroy();
        if (altered) {
          status = altered.status;
          body = altered.body;
          headers = {
            ...headers,
            'content-length': body.length,
            ...altered.headers,
          };
        }
      }
      return res.writeHead(status, headers).end(body);
    }
    function reply(status, value, location) {
      const body = JSON.stringify(value);
      const headers = {
        'content-type':
          status < 400 ? 'application/hal+json' : 'application/problem+json',
        ...(location && { location }),
      };
      if (req.method === 'GET' && status === 200) {
        headers['cache-control'] = 'private, no-cache';
        headers.vary =
          'authorization, accept, x-evidence-role, x-evidence-actor';
        headers.etag = `W/"${createHash('sha256').update(body).digest('hex')}"`;
        if (req.headers['if-none-match'] === headers.etag)
          return send(304, undefined, headers);
      }
      return send(status, body, headers);
    }
    function problem(status, code, field) {
      const pointer =
        field && `/${field.replaceAll('~', '~0').replaceAll('/', '~1')}`;
      let type = `https://evidence.local/problems/${code}`;
      if (code === 'input.forbiddenField') {
        if (fault === 'wrong-problem-type') type = 'urn:b0:wrong-problem-type';
        if (fault === 'missing-problem-type') type = undefined;
      }
      return reply(status, {
        type,
        title: titles[status],
        status,
        detail: titles[status],
        instance: url,
        code,
        ...(pointer && { errors: [{ pointer, code }] }),
      });
    }
    const missing = () => problem(404, 'resource.missing');
    const visible = (item) => (item?.tenant === tenant ? item : undefined);
    const get = (store, href) => visible(store.get(href));
    const visibleItems = (store) =>
      [...store].filter(([, item]) => visible(item));
    if (req.method === 'HEAD') return missing();
    if (rest.length > 0 || !['GET', 'POST'].includes(req.method))
      return missing();
    if (strictAuth) {
      const match =
        typeof actor === 'string' && /^fixture-([ab]):(.+)$/.exec(actor);
      if (!match || !roles.includes(match[2]) || !role)
        return problem(401, 'auth.unauthenticated');
      if (match[2] !== role) return problem(403, 'role.forbidden');
      tenant = match[1];
      if (req.method === 'GET') {
        const readers = isSourcing(url)
          ? [inquirer, proposer]
          : [buyer, confirmer];
        if (!readers.includes(role)) return problem(403, 'role.forbidden');
      }
    }

    const item = `/${collection}/${resource}`;
    const inquiry = get(inquiries, item);
    const quotation = get(quotations, item);
    const agreement = get(agreements, item);
    const payment = get(payments, item);
    if (req.method === 'GET') {
      const result = get(results, item);
      if (collection === 'quotations' && action === 'agreements') {
        const match = visibleItems(agreements).find(
          ([, entry]) => entry.quotation === item,
        );
        if (!match) return missing();
        const [href] = match;
        return reply(200, representation(href, { id: ids(href) }));
      }
      if (payment && action === 'confirmation') {
        if (!payment.result) return missing();
        const { value, links } = results.get(payment.result);
        return reply(200, representation(payment.result, value, links));
      }
      const inquiriesCollection = url === '/inquiries';
      const quotesCollection =
        collection === 'inquiries' && action === 'quotations';
      const agreementsCollection = url === '/agreements';
      const paymentsCollection =
        collection === 'agreements' && action === 'payments';
      if (
        inquiriesCollection ||
        quotesCollection ||
        agreementsCollection ||
        paymentsCollection
      ) {
        if (
          (quotesCollection && !inquiry) ||
          (paymentsCollection && !agreement)
        )
          return missing();
        const name = action ?? collection;
        const items = inquiriesCollection
          ? visibleItems(inquiries).map(([href, { value }]) =>
              representation(href, value, inquiryLinks(href)),
            )
          : quotesCollection
            ? visibleItems(quotations)
                .filter(([, quote]) => quote.inquiry === item)
                .map(([href, { value }]) =>
                  representation(href, value, { 'ev:rfp': link(item) }),
                )
            : agreementsCollection
              ? visibleItems(agreements).map(([href, entry]) =>
                  representation(
                    href,
                    entry.value,
                    agreementLinks(href, entry),
                  ),
                )
              : visibleItems(payments)
                  .filter(([, request]) => request.contract === item)
                  .map(([href, entry]) =>
                    representation(href, paymentValue(entry), {
                      'ev:contract': link(item),
                    }),
                  );
        const limit = Number(searchParams.get('limit') ?? '20');
        const offset = Number(searchParams.get('offset') ?? '0');
        if (
          !Number.isInteger(limit) ||
          limit < 1 ||
          limit > 100 ||
          !Number.isInteger(offset) ||
          offset < 0
        ) {
          return problem(400, 'request.malformed');
        }
        const page = (start) => `${url}?limit=${limit}&offset=${start}`;
        const last = Math.max(0, Math.ceil(items.length / limit) - 1) * limit;
        return reply(
          200,
          representation(
            url,
            {
              _embedded: {
                [`ev:${name}`]: items.slice(offset, offset + limit),
              },
              limit,
              offset,
              total: items.length,
            },
            {
              first: link(page(0)),
              last: link(page(last)),
              search: { href: `${url}{?offset,limit}`, templated: true },
              ...(offset > 0 && {
                prev: link(page(Math.max(0, offset - limit))),
              }),
              ...(offset < last && { next: link(page(offset + limit)) }),
            },
          ),
        );
      }
      if (action || !resource) return missing();
      if (payment) {
        return reply(
          200,
          representation(url, paymentValue(payment), {
            'ev:contract': link(payment.contract),
            ...(!payment.result &&
              role === confirmer &&
              fault !== 'missing-action' && {
                'ev:confirm-payment': link(`${url}/confirmation`),
              }),
            ...(payment.result && {
              'ev:confirmations': [link(`${url}/confirmation`)],
              'ev:result': {
                name: 'confirmation.payment',
                ...(templatedResult
                  ? {
                      href: '/payment-confirmations/{paymentConfirmationId}',
                      templated: true,
                    }
                  : link(payment.result)),
              },
            }),
          }),
        );
      }
      if (inquiry)
        return reply(
          200,
          representation(url, inquiry.value, {
            ...inquiryLinks(url),
            ...(role === proposer && {
              'ev:propose-quotation': link(`${url}/quotations`),
            }),
          }),
        );
      if (quotation)
        return reply(
          200,
          representation(url, quotation.value, {
            'ev:rfp': link(quotation.inquiry),
            ...(role === inquirer && {
              'ev:sign-agreement': link(`${sourcingUrl}${url}/agreements`),
            }),
          }),
        );
      if (agreement)
        return reply(
          200,
          representation(url, agreement.value, {
            ...agreementLinks(url, agreement),
            ...(role === buyer && {
              'ev:request-payment': link(`${procurementUrl}${url}/payments`),
            }),
          }),
        );
      if (result)
        return reply(200, representation(url, result.value, result.links));
      return missing();
    }

    const opening = url === '/inquiries';
    const offering = collection === 'inquiries' && action === 'quotations';
    const signing =
      url === '/agreements' ||
      (collection === 'quotations' && action === 'agreements');
    const requesting = collection === 'agreements' && action === 'payments';
    const confirming =
      collection === 'payment-requests' && action === 'confirmation';
    const writer = opening
      ? inquirer
      : offering
        ? proposer
        : signing
          ? resource
            ? inquirer
            : confirmer
          : requesting
            ? buyer
            : confirming
              ? confirmer
              : undefined;
    if (!writer) return missing();
    if (strictAuth && role !== writer) return problem(403, 'role.forbidden');
    if (
      (offering && !inquiry) ||
      (signing && resource && !quotation) ||
      (requesting && !agreement) ||
      (confirming && !payment)
    )
      return missing();

    const body = await json(req).catch(() => undefined);
    if (!body || typeof body !== 'object' || Array.isArray(body))
      return problem(400, 'request.malformed');
    const key = req.headers['idempotency-key'];
    const replayKey =
      idempotency &&
      !confirming &&
      key &&
      JSON.stringify([tenant, role, url, key]);
    let storedBody;
    if (idempotency && !confirming) {
      if (!replayKey) return problem(422, 'input.invalid');
      storedBody = JSON.stringify(
        Object.entries(body).sort(([a], [b]) => a.localeCompare(b)),
      );
      const previous = replays.get(replayKey);
      if (previous) {
        if (previous.input !== storedBody)
          return problem(422, 'idempotency.conflict');
        return reply(previous.status, previous.value, previous.href);
      }
    }
    const allowed = requesting
      ? ['expired_at', 'quantity', 'unit_price']
      : opening || offering
        ? ['expired_at']
        : [];
    if (confirming && fault === 'accept-derived') allowed.push('total_amount');
    const unknown = Object.keys(body).find((field) => !allowed.includes(field));
    if (unknown) return problem(422, 'input.forbiddenField', unknown);
    const clock = req.headers['x-evidence-asof'] ?? iso(Date.now());
    const time = Date.parse(clock);
    if (
      !Number.isFinite(time) ||
      !Number.isFinite(new Date(time + day).getTime())
    )
      return problem(400, 'request.malformed');
    if (
      body.expired_at !== undefined &&
      (typeof body.expired_at !== 'string' ||
        !Number.isFinite(Date.parse(body.expired_at)))
    ) {
      return problem(422, 'input.invalid', 'expired_at');
    }
    const id = `r${randomUUID()}`;
    const expired_at = body.expired_at ?? iso(time + day);
    function created(href, value, links, status = 201) {
      const hal = representation(href, value, {
        ...links,
        ...(status === 202 && { status: link(href) }),
      });
      if (replayKey)
        replays.set(replayKey, { input: storedBody, value: hal, status, href });
      return reply(status, hal, href);
    }
    if (opening) {
      const href = `/inquiries/${id}`;
      const value = { id, started_at: clock, expired_at };
      inquiries.set(href, { value, tenant });
      return created(href, value, inquiryLinks(href));
    }
    if (offering) {
      const href = `/quotations/${id}`;
      const value = { id, started_at: clock, expired_at };
      quotations.set(href, { value, inquiry: item, tenant });
      return created(href, value, { 'ev:rfp': link(item) });
    }
    if (signing) {
      const href = `/agreements/${id}`;
      const value = {
        id,
        signed_at: fault === 'clock' ? '2000-01-01T00:00:00Z' : clock,
        ...(fault === 'extra-field' && { extra: true }),
      };
      const agreement = { value, tenant, quotation: quotation && item };
      agreements.set(href, agreement);
      return created(
        relativeContractLocation ? href : procurementUrl + href,
        value,
        {
          ...agreementLinks(href, agreement),
          ...(role === buyer && {
            'ev:request-payment': link(`${procurementUrl}${href}/payments`),
          }),
        },
      );
    }
    if (requesting) {
      const { quantity, unit_price } = body;
      if (!Number.isSafeInteger(quantity) || quantity <= 0)
        return problem(422, 'input.invalid', 'quantity');
      if (
        typeof unit_price !== 'number' ||
        !Number.isFinite(unit_price) ||
        unit_price < 0 ||
        !Number.isFinite(quantity * unit_price)
      ) {
        return problem(422, 'input.invalid', 'unit_price');
      }
      const href = `/payment-requests/${id}`;
      const value = { id, quantity, unit_price, started_at: clock, expired_at };
      payments.set(href, { value, contract: item, tenant });
      return created(
        href,
        { ...value, requestState: 'open' },
        {
          'ev:contract': link(item),
          ...(fault === 'leaked-action' && {
            'ev:confirm-payment': link(`${href}/confirmation`),
          }),
        },
        asynchronous ? 202 : 201,
      );
    }
    if (payment.result) return problem(409, 'state.conflict');
    const href = `/payment-confirmations/${id}`;
    const value = {
      id,
      confirmed_at: clock,
      total_amount:
        payment.value.quantity * payment.value.unit_price +
        (fault === 'amount' ? 1 : 0),
    };
    payment.result = href;
    const links = receiptLinks(item, payment);
    results.set(href, { value, links, tenant });
    return created(href, value, links);
  };
  const backends = [];
  const start = async (listener) => {
    const server = await listen(listener);
    backends.push(server);
    return server.url;
  };
  const close = async () => {
    await Promise.all(backends.splice(0).map((server) => server.close()));
  };
  try {
    if (!split) {
      const url = await start(handler);
      return { url, sourcing: url, procurement: url, calls, injected, close };
    }
    sourcingUrl = await start((req, res) =>
      isSourcing(req.url) ? handler(req, res) : res.writeHead(404).end(),
    );
    procurementUrl = await start((req, res) =>
      !isSourcing(req.url) ? handler(req, res) : res.writeHead(404).end(),
    );
    const gateway = await start((req, res) => {
      const upstream = isSourcing(req.url) ? sourcingUrl : procurementUrl;
      const forwarded = request(
        upstream + req.url,
        { method: req.method, headers: req.headers },
        (response) => {
          res.writeHead(response.statusCode, response.headers);
          response.on('error', (error) => res.destroy(error));
          response.pipe(res);
        },
      );
      forwarded.on('error', (error) => res.destroy(error));
      res.on('close', () => forwarded.destroy());
      req.pipe(forwarded);
    });
    return {
      url: gateway,
      sourcing: sourcingUrl,
      procurement: procurementUrl,
      calls,
      injected,
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function withPaymentServer(fault, run, options) {
  const { url, close, ...services } = await startPaymentServer(fault, options);
  try {
    return await run(url, services);
  } finally {
    await close();
  }
}
